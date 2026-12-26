using System.Runtime.InteropServices;
using System.Text;

static class Raw
{
    [StructLayout(LayoutKind.Sequential)]
    internal struct Device { public nint Handle; public uint Type; }
    [StructLayout(LayoutKind.Sequential)]
    internal struct Registration { public ushort Page, Usage; public uint Flags; public nint Target; }
    [StructLayout(LayoutKind.Sequential)]
    internal struct Header { public uint Type, Size; public nint Device, Param; }
    [StructLayout(LayoutKind.Sequential)]
    internal struct Packet
    {
        public Header Head;
        public ushort Scan, Flags, Reserved, VirtualKey;
        public uint Message, Extra;
    }

    [DllImport("user32.dll", SetLastError = true)]
    static extern uint GetRawInputDeviceList([Out] Device[]? list, ref uint count, uint size);
    [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern uint GetRawInputDeviceInfo(nint device, uint command, StringBuilder? name, ref uint length);
    [DllImport("user32.dll", SetLastError = true)]
    static extern bool RegisterRawInputDevices(Registration[] devices, uint count, uint size);
    [DllImport("user32.dll")]
    static extern uint GetRawInputData(nint input, uint command, out Packet packet, ref uint size, uint headerSize);

    public static void Register(nint window)
    {
        Registration r = new() { Page = 1, Usage = 6, Flags = 0x2000, Target = window }; // DEVNOTIFY, foreground only
        if (!RegisterRawInputDevices([r], 1, (uint)Marshal.SizeOf<Registration>()))
            throw new System.ComponentModel.Win32Exception();
    }

    public static bool Read(nint input, out Packet packet)
    {
        uint size = (uint)Marshal.SizeOf<Packet>();
        return GetRawInputData(input, 0x10000003, out packet, ref size,
            (uint)Marshal.SizeOf<Header>()) == Marshal.SizeOf<Packet>() && packet.Head.Type == 1;
    }

    public static Dictionary<nint, string> List()
    {
        uint count = 0, stride = (uint)Marshal.SizeOf<Device>();
        if (GetRawInputDeviceList(null, ref count, stride) == uint.MaxValue)
            throw new System.ComponentModel.Win32Exception();
        Device[] devices = new Device[count];
        uint n = GetRawInputDeviceList(devices, ref count, stride);
        if (n == uint.MaxValue) throw new System.ComponentModel.Win32Exception();
        Dictionary<nint, string> result = new();
        foreach (var d in devices.Take((int)n).Where(d => d.Type == 1))
        {
            uint length = 0;
            if (GetRawInputDeviceInfo(d.Handle, 0x20000007, null, ref length) == uint.MaxValue) continue;
            StringBuilder name = new((int)length);
            if (GetRawInputDeviceInfo(d.Handle, 0x20000007, name, ref length) == uint.MaxValue) continue;
            // Raw Input exposes an interface path. Strip the interface GUID, not the HID collection.
            string path = name.ToString();
            int suffix = path.LastIndexOf("#{", StringComparison.Ordinal);
            if (path.StartsWith(@"\\?\") && suffix > 4)
                result[d.Handle] = path[4..suffix].Replace('#', '\\');
        }
        return result;
    }
}

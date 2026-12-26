using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Win32;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Text.Json;

using Maps = System.Collections.Generic.Dictionary<string, System.Collections.Generic.Dictionary<string, string>>;

sealed class Editor : Form
{
    const string Root = @"HKEY_LOCAL_MACHINE\SYSTEM\CurrentControlSet\Services\kbdralt\Parameters";
    const string ToolHash = "F5108D2E4B80B72AE2A873B87137798910C3D54A3113D1F58075D6827E63A059";
    static readonly string Data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ManyKeys");
    static readonly string Draft = Path.Combine(Data, "draft.json");
    static readonly string Workspace = Path.Combine(Data, "workspace.json");
    static readonly string ToolFile = Path.Combine(Data, "editor-path.txt");
    Dictionary<nint, string> handles = new();
    bool identifying;
    static readonly Keyboard[] Examples = [
        new(@"HID\VID_046D&PID_B342\A","K380",true),
        new(@"HID\VID_046D&PID_B33B\B","K780",true),
        new(@"HID\VID_1234&PID_5678\1","list",true),
        new(@"HID\VID_1234&PID_5678\2","list",true)
    ];
    readonly WebView2 browser = new() { Dock = DockStyle.Fill };
    readonly System.Windows.Forms.Timer poll = new() { Interval = 900 };
    readonly bool test;
    bool busy;
    string status = "";
    Guid revision;
    static object? Read(string name) => Registry.GetValue(Root, name, null);
    static byte[] Runtime(string name) => Registry.GetValue(Root + @"\Runtime", name, null) as byte[] ?? [];
    static Guid Revision() => Read("ActiveGeneration") is byte[] { Length: 32 } b ? new Guid(b.AsSpan(0, 16)) : Guid.Empty;
    internal Keyboard[] Devices()
    {
        if (test) return Examples;
        handles = Raw.List();
        using var rt = Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Services\kbdralt\Parameters\Runtime");
        var names = rt?.GetValueNames() ?? [];
        return handles.Values.Distinct(StringComparer.OrdinalIgnoreCase).Select(path =>
        {
            var exact = names.FirstOrDefault(n => n.Equals(path, StringComparison.OrdinalIgnoreCase));
            return new Keyboard((exact ?? path).ToUpperInvariant(), Profiles.Layout(path), exact != null);
        }).OrderBy(d => d.layout, StringComparer.Ordinal).ThenBy(d => d.id, StringComparer.Ordinal).ToArray();
    }
    protected override void WndProc(ref Message m)
    {
        if (identifying && m.Msg == 0xff && m.WParam == 0 && Raw.Read(m.LParam, out var packet)
            && (packet.Flags & 1) == 0 && handles.TryGetValue(packet.Head.Device, out var id))
        {
            identifying = false;
            Send(new { kind = "identified", id = id.ToUpperInvariant() });
        }
        base.WndProc(ref m);
    }
    static bool Engine() => Runtime(":Engine") is { Length: 16 } e && BitConverter.ToInt64(e) == 2;
    public Editor(bool testing)
    {
        test = testing; Text = "ManyKeys  ·  键盘映射"; StartPosition = FormStartPosition.CenterScreen;
        var area = Screen.PrimaryScreen!.WorkingArea;
        var scale = Math.Min(DeviceDpi / 96.0, Math.Min(area.Width / 1320.0, area.Height / 960.0));
        ClientSize = new Size((int)(1240 * scale), (int)(870 * scale)); MinimumSize = new Size(840, 640);
        Controls.Add(browser); Directory.CreateDirectory(Data);
        FormClosing += (_, e) => e.Cancel = busy;
        Shown += async (_, _) =>
        {
            try
            {
                var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Data, "WebView"));
                await browser.EnsureCoreWebView2Async(env);
                var core = browser.CoreWebView2;
                void Fit() => browser.ZoomFactor = Math.Clamp(Math.Min(ClientSize.Width / 1110d, ClientSize.Height / 855d) * 96 / DeviceDpi, 0.50, 1);
                Fit(); ResizeEnd += (_, _) => Fit(); SizeChanged += (_, _) => { if (WindowState != FormWindowState.Minimized) Fit(); };
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = false;
                core.NewWindowRequested += (_, a) => a.Handled = true;
                bool first = true;
                core.NavigationStarting += (_, a) => { a.Cancel = !first; first = false; };
                if (!test) Raw.Register(Handle);
                core.WebMessageReceived += async (_, a) =>
                {
                    try { await Receive(a.WebMessageAsJson); }
                    catch (Exception ex) { if (test) { File.WriteAllText("obj/ui-error.txt", ex.ToString()); Close(); } else Send(new { kind = "error", text = ex.Message }); }
                };
                static string Asset(string name)
                {
                    using var stream = typeof(Editor).Assembly.GetManifestResourceStream("ManyKeys." + name)!;
                    using var reader = new StreamReader(stream);
                    return reader.ReadToEnd();
                }
                core.NavigateToString(Asset("Editor.html").Replace("/* CSS */", Asset("Editor.css")).Replace("/* JS */", Asset("Editor.js")));
                poll.Tick += (_, _) => { try { UpdateStatus(); } catch { status = ""; } };
            }
            catch (Exception ex) { MessageBox.Show(ex.Message); Close(); }
        };
        FormClosed += (_, _) => poll.Dispose();
    }
    void Send(object data) => browser.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(data));
    void UpdateStatus()
    {
        var r = test ? Array.Empty<byte>() : Runtime(":Generation");
        int seconds = 0;
        if (r.Length == 28 && BitConverter.ToInt32(r, 16) != 0 && Read("TrialGeneration") is byte[] { Length: 32 } trial)
            seconds = Math.Max(1, (int)Math.Ceiling((DateTime.FromFileTimeUtc(BitConverter.ToInt64(trial, 8)) - DateTime.UtcNow).TotalSeconds));
        var next = JsonSerializer.Serialize(new
        {
            kind = "status",
            engine = test || Engine(),
            devices = Devices(),
            seconds,
            error = r.Length == 28 && BitConverter.ToInt32(r, 24) != 0,
            pending = r.Length == 28 && BitConverter.ToInt32(r, 20) != 0
        });
        if (status != next) { browser.CoreWebView2.PostWebMessageAsJson(next); status = next; }
    }
    string ConfigTool()
    {
        var file = "KbdRAltConfig.exe";
        var paths = new List<string> { Path.Combine(AppContext.BaseDirectory, "tools", file) };
        if (File.Exists(ToolFile)) paths.Insert(0, File.ReadAllText(ToolFile).Trim());
        for (var d = new DirectoryInfo(AppContext.BaseDirectory); d != null; d = d.Parent)
        {
            if (File.Exists(Path.Combine(d.FullName, "ManyKeys.csproj")))
            {
                paths.Add(Path.Combine(d.FullName, "tools", file));

                break;
            }
        }
        static bool Verified(string p) => File.Exists(p) && Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(p))) == ToolHash;
        foreach (var p in paths) if (Verified(p)) return p;
        using var open = new OpenFileDialog { Title = "请选择 KbdRAlt 0.3.3 完整包内的 KbdRAltConfig.exe", Filter = "KbdRAlt 配置工具|KbdRAltConfig.exe" };
        if (open.ShowDialog(this) != DialogResult.OK) throw new OperationCanceledException("已取消选择工具");
        if (!Verified(open.FileName)) throw new InvalidDataException("文件与已验证的 KbdRAlt 0.3.3 不匹配");
        File.WriteAllText(ToolFile, open.FileName);
        return open.FileName;
    }
    async Task Receive(string json)
    {
        using var doc = JsonDocument.Parse(json);
        var msg = doc.RootElement; string? op = msg.GetProperty("op").GetString();
        if (op == "ready")
        {
            revision = Revision(); UpdateStatus(); poll.Start();
            if (test) Directory.CreateDirectory("obj");
            Send(new
            {
                kind = "load",
                test,
                workspace = !test && File.Exists(Workspace) ? File.ReadAllText(Workspace) : null,
                source = !test && File.Exists(Draft) ? File.ReadAllText(Draft) : null
            });
            return;
        }
        if (test)
        {
            if (op == "fail") { File.WriteAllText("obj/ui-error.txt", json); Close(); return; }
            if (op == "snapshot")
            {
                var name = msg.GetProperty("name").GetString() switch { "dark" => "dark", "list" => "list", _ => "light" };
                await Task.Delay(260);
                using (var f = File.Create("obj/" + name + ".png")) await browser.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, f);
                if (name == "list")
                {
                    var sample = msg.GetProperty("maps").Deserialize<Maps>()!;
                    var sampleLinks = msg.GetProperty("links").Deserialize<Dictionary<string, Binding>>()!;
                    File.WriteAllText("obj/sample.bound.json", Profiles.Build(sample, sampleLinks, Examples));
                    Send(new { kind = "roundtrip", source = Profiles.Build(sample, sampleLinks) });
                }
                else Send(new { kind = "continue", name });
            }
            if (op == "finish") { File.WriteAllText("obj/ui-check.txt", msg.GetProperty("result").GetString()); Close(); }
            return;
        }
        if (op == "identify") { identifying = msg.GetProperty("enabled").GetBoolean(); return; }
        if (busy && op != "draft") return;
        if (op == "import")
        {
            using var open = new OpenFileDialog { Filter = "KbdRAlt 配置|*.json" };
            if (open.ShowDialog(this) == DialogResult.OK)
            {
                if (new FileInfo(open.FileName).Length > 1024 * 1024) throw new Exception("配置文件过大");
                Send(new { kind = "import", source = File.ReadAllText(open.FileName) });
            }
            return;
        }
        if (op is not ("draft" or "export" or "preview" or "save" or "rollback")) return;
        var maps = msg.GetProperty("maps").Deserialize<Maps>()!;
        var links = msg.GetProperty("links").Deserialize<Dictionary<string, Binding>>()!;
        var portable = Profiles.Build(maps, links);
        if (op == "draft")
        {
            File.WriteAllText(Workspace + ".tmp", JsonSerializer.Serialize(new { source = portable, links })); File.Move(Workspace + ".tmp", Workspace, true); Send(new { kind = "saved" }); return;
        }
        if (op == "export")
        {
            using var save = new SaveFileDialog { Filter = "KbdRAlt 配置|*.json", FileName = "ManyKeys-profile.json" };
            if (save.ShowDialog(this) == DialogResult.OK) { File.WriteAllText(save.FileName, portable); Send(new { kind = "notice", text = "配置已导出" }); }
            return;
        }
        busy = true;
        try { await Apply(op, maps, links); }
        finally { busy = false; Send(new { kind = "idle" }); }
    }
    async Task Apply(string op, Maps maps, Dictionary<string, Binding> links)
    {
        if (!Engine()) throw new Exception("未检测到 KbdRAlt 驱动");
        if (Revision() != revision) throw new Exception("系统配置已被其他程序修改，请重新打开应用并核对配置");
        var exe = ConfigTool();
        var file = Path.Combine(Data, Guid.NewGuid() + ".json");
        try
        {
            if (op != "rollback") File.WriteAllText(file, Profiles.Build(maps, links, Devices()));
            var info = new ProcessStartInfo(exe) { UseShellExecute = true, Verb = "runas", WorkingDirectory = Path.GetDirectoryName(exe)! };
            foreach (var a in new[] { "--generation", op, revision.ToString(), op == "rollback" ? "-" : file }) info.ArgumentList.Add(a);
            using var p = Process.Start(info) ?? throw new Exception("配置程序启动失败");
            await p.WaitForExitAsync();
            if (p.ExitCode != 0) throw new Exception("驱动未接受配置，请检查授权或是否有可回退的版本");
            revision = Revision();
            var expected = op == "preview" && Read("TrialGeneration") is byte[] { Length: 32 } t ? new Guid(t.AsSpan(16)) : revision;
            for (int i = 0; i < 35; i++)
            {
                await Task.Delay(100);
                var r = Runtime(":Generation");
                if (r.Length == 28 && new Guid(r.AsSpan(0, 16)) == expected && BitConverter.ToInt64(r, 20) == 0
                    && (BitConverter.ToInt32(r, 16) != 0) == (op == "preview"))
                {
                    UpdateStatus(); Send(new { kind = "notice", text = op == "preview" ? "试用已开始，15 秒后自动恢复" : op == "save" ? "已确认驱动应用新配置" : "系统配置已回退，草稿保留" }); return;
                }
            }
            throw new Exception("已提交，尚未确认生效。请松开所有按键并检查驱动状态");
        }
        finally { File.Delete(file); }
    }
}

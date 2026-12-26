// SPDX-License-Identifier: GPL-3.0-only
using System.Text.Json;
using Maps = System.Collections.Generic.Dictionary<string, System.Collections.Generic.Dictionary<string, string>>;

static class ProfileChecks
{
    public static void Run()
    {
        static void Assert(bool ok)
        {
            if (!ok) throw new InvalidDataException("Profile check failed");
        }

        Assert(Profiles.Layout(@"HID\{test}_VID&0002046d_PID&b342&Col01\1") == "K380");
        Assert(Profiles.Layout(@"HID\{test}_Dev_VID&02046D_PID&B33B_REV&0001\2") == "K780");
        Assert(Profiles.Layout(@"HID\VID_046D&PID_B342\X") == "K380");
        Assert(Profiles.Layout(@"HID\VID_1234&PID_B342\X") == "list");
        Keyboard[] devices = [new("first", "list", true), new("second", "list", true)];
        Maps maps = new()
        {
            ["Left"] = new() { ["1E"] = "30" },
            ["Right"] = new() { ["1E"] = "1D 2E" }
        };
        Dictionary<string, Binding> links = new()
        {
            ["Left"] = new("first", "list"),
            ["Right"] = new("second", "list")
        };
        using var portable = JsonDocument.Parse(Profiles.Build(maps, links));
        foreach (var profile in portable.RootElement.GetProperty("Keyboards").EnumerateArray())
            Assert(profile.GetProperty("Devices").GetArrayLength() == 0);

        using var bound = JsonDocument.Parse(Profiles.Build(maps, links, [devices[1], devices[0]]));
        var boards = bound.RootElement.GetProperty("Keyboards");
        Assert(boards[0].GetProperty("Devices")[0].GetString() == "first");
        Assert(boards[1].GetProperty("Devices")[0].GetString() == "second");
        Assert(boards[0].GetProperty("Rules")[0].GetProperty("Output").GetString() == "30");
        Assert(boards[1].GetProperty("Rules")[0].GetProperty("Mode").GetString() == "Chord");
        void Reject(Keyboard[] online)
        {
            try { Profiles.Build(maps, links, online); }
            catch (InvalidDataException) { return; }
            throw new Exception("Invalid profile accepted");
        }
        Reject([devices[0]]);
        Reject([devices[0], devices[1] with { ready = false }]);
        links["Right"] = links["Left"];
        Reject(devices);
        links.Remove("Right");
        Reject(devices);
        maps.Remove("Right");
        maps["Left"]["1E"] = "FF";
        Reject(devices);
        Console.WriteLine("PASS: layout selection, portable export, independent bindings, invalid and offline profiles");
    }
}

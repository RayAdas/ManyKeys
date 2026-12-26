// SPDX-License-Identifier: GPL-3.0-only
using System.Text.Json;
using System.Text.RegularExpressions;
using Maps = System.Collections.Generic.Dictionary<string, System.Collections.Generic.Dictionary<string, string>>;

record Keyboard(string id, string layout, bool ready);
record Binding(string id, string layout);

static class Profiles
{
    // Layout detection is only a suggestion. Matching for the driver always uses the complete instance ID.
    public static string Layout(string path)
    {
        var match = Regex.Match(path, @"VID[&_](?:[0-9A-F]{2,4})?046D[&_]+PID[&_](B342|B33B)(?![0-9A-F])", RegexOptions.IgnoreCase);
        if (!match.Success) return "list";
        return match.Groups[1].Value.Equals("B342", StringComparison.OrdinalIgnoreCase) ? "K380" : "K780";
    }

    public static string Build(Maps maps, Dictionary<string, Binding> bindings, Keyboard[]? online = null)
    {
        if (maps.Count is < 1 or > 63 || maps.Keys.Distinct(StringComparer.OrdinalIgnoreCase).Count() != maps.Count)
            throw new InvalidDataException("需要 1 到 63 个名称不同的配置");
        var assigned = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        static bool Valid(string k) => Regex.IsMatch(k, @"\A(E0:)?[0-9A-F]{2}\z") && !k.EndsWith("00") && !k.EndsWith("FF");
        var keyboards = maps.Select(entry =>
        {
            var name = entry.Key;
            if (string.IsNullOrWhiteSpace(name) || name.Length > 40 || name.Any(char.IsControl) || name.Equals("All keyboards", StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("配置名无效");
            var rules = entry.Value.Select(pair =>
            {
                var keys = pair.Value.Split(' ');
                if (!Valid(pair.Key) || keys.Length is < 1 or > 8 || !keys.All(Valid) || keys.Distinct().Count() != keys.Length)
                    throw new InvalidDataException("按键组合无效");
                return new { Key = pair.Key, Mode = keys.Length == 1 ? "Remap" : "Chord", Output = string.Join(" + ", keys) };
            }).ToArray();
            string[] ids = [];
            if (online != null && rules.Length > 0)
            {
                if (!bindings.TryGetValue(name, out var b) || string.IsNullOrWhiteSpace(b.id))
                    throw new InvalidDataException($"请先给「{name}」绑定键盘");
                var device = online.SingleOrDefault(d => d.ready && d.id.Equals(b.id, StringComparison.OrdinalIgnoreCase));
                if (device == null) throw new InvalidDataException($"「{name}」未连接或驱动尚未识别，请检查设备绑定");
                if (!assigned.Add(device.id)) throw new InvalidDataException("一把键盘只能绑定到一份配置");
                if (device.id.Length > 200) throw new InvalidDataException("设备 ID 超过 KbdRAlt 支持的长度");
                ids = [device.id];
            }
            return new { Name = name, Devices = ids, Rules = rules };
        }).ToArray();
        return JsonSerializer.Serialize(new { Version = 2, Name = "ManyKeys", Layers = new[] { "Base" }, Global = new { Name = "All keyboards", Rules = Array.Empty<int>() }, Keyboards = keyboards }, new JsonSerializerOptions { WriteIndented = true });
    }
}

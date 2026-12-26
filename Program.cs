static class Program
{
    [STAThread]
    static void Main(string[] args)
    {
        if (args.Contains("--self-test")) { ProfileChecks.Run(); return; }
        ApplicationConfiguration.Initialize();
        if (args.Contains("--devices"))
        {
            using var editor = new Editor(false);
            var summary = editor.Devices().Select(d => new { d.layout, d.ready });
            Console.WriteLine(System.Text.Json.JsonSerializer.Serialize(summary));
            return;
        }
        Application.Run(new Editor(args.Contains("--ui-test")));
    }
}



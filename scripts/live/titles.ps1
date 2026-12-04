Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices; using System.Collections.Generic;
public class W { public delegate bool CB(IntPtr h, IntPtr l);
[DllImport("user32.dll")] public static extern bool EnumWindows(CB cb, IntPtr l);
[DllImport("user32.dll")] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
[DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
public static List<string> All(HashSet<uint> pids){ var r=new List<string>(); EnumWindows((h,l)=>{ uint p; GetWindowThreadProcessId(h,out p); if(pids.Contains(p)&&IsWindowVisible(h)){var s=new StringBuilder(256);GetWindowText(h,s,256); if(s.Length>0) r.Add(s.ToString());} return true;},IntPtr.Zero); return r; } }
"@
$set = New-Object 'System.Collections.Generic.HashSet[uint32]'
Get-Process electron | ForEach-Object { [void]$set.Add([uint32]$_.Id) }
[W]::All($set) -join ' || '

' LifeTempo auto-start: wait up to 2 minutes for autostart.ps1 next to this file, then launch hidden.
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
target = scriptDir & "\autostart.ps1"
For i = 1 To 24
  If fso.FileExists(target) Then
    sh.Run "powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File """ & target & """", 0, False
    WScript.Quit 0
  End If
  WScript.Sleep 5000
Next

' IHUI edge bundle drift watcher - run hidden, never pop a console window
Set sh = CreateObject("WScript.Shell")
sh.Run "cmd /c ""C:\DevEnv\runtimes\node\node.exe"" ""C:\DevEnv\ihui-prod\deploy\win\edge-bundle-watch.mjs"" >> ""C:\DevEnv\ihui-prod\logs\edge-bundle-watch.log"" 2>&1", 0, False

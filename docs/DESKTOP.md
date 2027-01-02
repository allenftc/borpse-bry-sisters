# The desktop app

`desktop/` puts the game in its own window with Electron: the same page and the same small server, run from the app's folder. No rewrite, and no separate version to keep up.

```
npm i --no-save electron @electron/packager
npm run desktop              # Windows, into dist-desktop/
npm run desktop -- linux
```

- **Borpse Bry Sisters.exe** starts the game. F11 or Alt+Enter switches full screen.
- **Host for friends.bat** starts it so other computers on the network can join. Windows may ask about the firewall.
- It asks for the faster graphics card on laptops that have two. It still draws through WebGL, so DLSS and ray tracing are not available.
- Saves are separate from the browser's. Use **Save Files** to move one over.
- The app is not signed, so Windows SmartScreen warns the first time.

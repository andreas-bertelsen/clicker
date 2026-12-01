# Clicker

Use an iPhone or Android phone to advance or go back through a PDF presentation on Windows or macOS. The computer and phone need to be able to reach each other on the same local network. The PDF stays on the computer.

## Start presenting

1. [Download the Clicker ZIP](https://github.com/andreas-bertelsen/clicker/archive/refs/heads/main.zip), or select **Code → Download ZIP** on GitHub.
2. Extract the ZIP to a folder on your computer, such as **Downloads**. On Windows, use **Extract All** in File Explorer to put the files on your Windows drive.
3. Double-click **Start Clicker.cmd** on Windows or **Start Clicker.command** on macOS. Keep the launcher window open. If your computer needs Node.js, Clicker downloads a verified copy on first launch and keeps it for later. This download requires internet access once.
4. Join the same Wi-Fi on both devices. Scan the QR code with your phone’s camera, open the link, and wait for **Connected**.
5. Open the PDF on your computer, enter your PDF viewer’s **Presentation Mode**, and leave the viewer focused. Use **Next slide** or **Previous** on the phone.

Use the setup page’s **Navigation keys** setting if your viewer uses Page Up and Page Down. If browser fullscreen scrolls through the document, use the PDF viewer’s own Presentation Mode for one page per press. Firefox’s built-in PDF viewer supports this mode with Left and Right arrow keys.

- **Windows** may ask whether Node.js can accept incoming connections. Allow access on your private network. Use a normally launched browser window so Windows can deliver the keyboard events.
- **macOS** may ask you to approve the downloaded launcher. If you see that prompt and trust this copy, follow Apple’s [Open Anyway instructions](https://support.apple.com/en-us/102445). To enable keystrokes, allow the launcher app, usually Terminal, in **System Settings → Privacy & Security → Accessibility**. On the first slide press, allow the launcher to control **System Events** if macOS prompts you. Check **Privacy & Security → Automation** if keystrokes are still blocked.
- **Pairing** uses local HTTP. Use a trusted Wi-Fi network. If a guest network keeps devices from reaching one another, try a different Wi-Fi network or hotspot. If setup lists multiple computer addresses, choose the Wi-Fi or Ethernet address on the phone’s network and rescan.
- Use **Pause remote** while switching away from the presentation. **New pairing link** disconnects phones using the previous link. Close the launcher or press Ctrl+C when you finish.

## Android volume buttons

The browser remote works on Android without a phone app. The optional native client in `android/` adds **Pocket mode**.

1. Build and install the native client from the `android` folder using JDK 17, Gradle 8.9, and Android SDK 35 with SDK Build Tools 34.0.0. From that folder, run `gradle :app:assembleDebug` and install `app/build/outputs/apk/debug/app-debug.apk` on your phone. You can also use Android Studio with Gradle 8.9 to run the app on a connected device.
2. Scan the desktop code and share its URL from the phone browser to **Clicker**, or paste the full pairing link into the app. Tap **Connect**.
3. Tap **Pocket mode**. Volume Up advances and Volume Down goes back. The app dims the display, keeps it awake, and hides the touch slide controls. Press and hold **Hold to exit pocket mode** to restore the touch controls.

The Android app needs to be visible and unlocked for pocket mode. The browser remote uses on-screen controls and needs to be open and awake on both Android and iPhone.

## Local verification

With Node.js 22 or later installed, run `npm test` for the launcher, pairing, and command tests. Run `npm start` to start Clicker from a terminal.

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

1. Use JDK 17 or later, Android SDK 35, and Build Tools 35.0.0. On Windows, extract to a folder on your Windows drive and double-click **Build Clicker APK.cmd** in the `android` folder. It detects a standard Android Studio installation. You can also open that folder in Android Studio, or build from it with `gradlew.bat :app:assembleDebug` on Windows or `./gradlew :app:assembleDebug` on macOS or Linux. The included wrapper downloads Gradle on first use.
2. On Windows, enable **USB debugging** on your phone, connect it by USB, and approve the debugging prompt on the unlocked phone. Double-click **Install Clicker APK.cmd** in the same folder as the build launcher. You can also open `app/build/outputs/apk/debug/app-debug.apk` on the phone or run the app from Android Studio.
3. Scan the desktop code and share its URL from the phone browser to **Clicker**, or paste the full pairing link into the app. Tap **Connect**.
4. Tap **Pocket mode**. Volume Up advances and Volume Down goes back. The app dims the display, keeps it awake, and hides the touch slide controls. Press and hold **Hold to exit pocket mode** to restore the touch controls.

The Android app needs to be visible and unlocked for pocket mode. The browser remote uses on-screen controls and needs to be open and awake on both Android and iPhone.

## Local verification

With Node.js 22 or later installed, run `npm test` for the launcher, pairing, and command tests. Run `npm start` to start Clicker from a terminal.

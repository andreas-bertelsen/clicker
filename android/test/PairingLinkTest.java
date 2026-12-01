package dev.local.clicker;

public final class PairingLinkTest {
    public static void main(String[] args) {
        String valid = "http://192.168.1.7:48213/#abcdefghijklmnopqrstuv";
        PairingLink link = PairingLink.parse(" " + valid + "\n");
        if (!link.origin.equals("http://192.168.1.7:48213") ||
                !link.token.equals("abcdefghijklmnopqrstuv")) {
            throw new AssertionError("Pairing should preserve the computer and session token");
        }
        PairingLink defaultPort = PairingLink.parse(valid.replace(":48213", ""));
        if (!defaultPort.origin.equals("http://192.168.1.7")) {
            throw new AssertionError("Pairing should support browser-normalized HTTP URLs");
        }
        for (String input : new String[] {
                valid.replace("192.168.1.7", "256.1.1.7"),
                valid.replace("192.168.1.7", "example.com"),
                valid.replace("192.168.1.7", "name@192.168.1.7"),
                valid.replace(":48213", ":"),
                valid.replace(":48213", ":65536"),
                valid.replace("/#", "/?redirect=yes#"),
                valid.replace("/#", "/setup#"),
                valid.replace("#", ""),
                valid.replace("http:", "file:")
        }) {
            try {
                PairingLink.parse(input);
                throw new AssertionError("Accepted an invalid pairing link");
            } catch (IllegalArgumentException expected) {
                // A pasted URL must be a Clicker pairing link.
            }
        }
        System.out.println("Android pairing link checks passed");
    }
}

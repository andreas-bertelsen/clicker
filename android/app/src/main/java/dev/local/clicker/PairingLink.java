package dev.local.clicker;

import java.net.URI;

final class PairingLink {
    final String origin;
    final String token;

    private PairingLink(String origin, String token) {
        this.origin = origin;
        this.token = token;
    }

    static PairingLink parse(String input) {
        URI uri = URI.create(input.trim());
        String host = uri.getHost();
        int port = uri.getPort();
        String token = uri.getRawFragment();
        if (!"http".equals(uri.getScheme()) || !isIpv4(host) || port == 0 || port > 65535 ||
                uri.getRawUserInfo() != null || uri.getRawQuery() != null ||
                (port == -1 && !host.equals(uri.getRawAuthority())) ||
                !"/".equals(uri.getRawPath()) || token == null || !token.matches("[A-Za-z0-9_-]{22}")) {
            throw new IllegalArgumentException("Invalid Clicker pairing link");
        }
        String authority = port == -1 || port == 80 ? host : host + ":" + port;
        return new PairingLink("http://" + authority, token);
    }

    private static boolean isIpv4(String host) {
        if (host == null || !host.matches("[0-9]{1,3}(\\.[0-9]{1,3}){3}")) return false;
        for (String octet : host.split("\\.")) {
            if (Integer.parseInt(octet) > 255 || (octet.length() > 1 && octet.charAt(0) == '0')) {
                return false;
            }
        }
        return true;
    }
}

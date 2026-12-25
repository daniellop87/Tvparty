package casa.tvparty;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Una dirección tecleada o leída de un QR, ya limpia: servidor y, si lo trae, código de sala. */
final class Address {
    private static final Pattern FORM = Pattern.compile("^(?:(https?)://)?([a-z0-9.-]+)(?::(\\d{1,5}))?(?:/(?:j/([a-z]{4}))?[^\\s]*)?$", Pattern.CASE_INSENSITIVE);
    final String origin, code;

    private Address(String origin, String code) { this.origin = origin; this.code = code; }

    /** Devuelve null si no hay quien lo entienda. */
    static Address parse(String text) {
        Matcher m = FORM.matcher(text == null ? "" : text.trim());
        if (!m.matches()) return null;
        String scheme = m.group(1), host = m.group(2).toLowerCase(), port = m.group(3);
        if (host.startsWith(".") || host.endsWith(".")) return null;
        // En casa: http y el puerto 3000 de serie. Un dominio de verdad suele llevar HTTPS.
        boolean home = host.matches("[\\d.]+") || !host.contains(".") || host.endsWith(".local") || host.endsWith(".lan") || host.endsWith(".home");
        if (scheme == null) { scheme = home || port != null ? "http" : "https"; if (home && port == null) port = "3000"; }
        return new Address(scheme.toLowerCase() + "://" + host + (port == null ? "" : ":" + port), m.group(4) == null ? "" : m.group(4).toUpperCase());
    }
}

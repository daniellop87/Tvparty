package casa.tvparty;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Una dirección tecleada, leída de un QR o que trae un enlace, ya limpia: servidor y a qué página del mando lleva. */
final class Address {
    private static final Pattern FORM = Pattern.compile("^(?:(https?|sofarra)://)?([a-z0-9.-]+)(?::(\\d{1,5}))?(?:/(j/[a-z]{4}(?![a-z])|jugar(?![a-z]))?([^\\s#]*)(#[\\w=-]{1,60})?[^\\s]*)?$", Pattern.CASE_INSENSITIVE);
    /** page: «/j/ABCD», «/jugar» o vacío. Lleva detrás lo que diga el QR de un perfil o de una cuenta. */
    final String origin, host, page;

    private Address(String origin, String host, String page) { this.origin = origin; this.host = host; this.page = page; }

    /** Devuelve null si no hay quien lo entienda. */
    static Address parse(String text) {
        Matcher m = FORM.matcher(text == null ? "" : text.trim());
        if (!m.matches()) return null;
        String scheme = m.group(1) == null ? null : m.group(1).toLowerCase(), host = m.group(2).toLowerCase(), port = m.group(3);
        if (host.startsWith(".") || host.endsWith(".")) return null;
        // El botón «Abrir la app» de la web: sofarra://servidor/j/ABCD?s=http
        if ("sofarra".equals(scheme)) scheme = "?s=http".equals(m.group(5)) ? "http" : "https";
        // En casa: http y el puerto 3000 de serie. Un dominio de verdad suele llevar HTTPS.
        boolean home = host.matches("[\\d.]+") || !host.contains(".") || host.endsWith(".local") || host.endsWith(".lan") || host.endsWith(".home");
        if (scheme == null) { scheme = home || port != null ? "http" : "https"; if (home && port == null) port = "3000"; }
        String page = m.group(4) == null ? "" : "/" + (m.group(4).equalsIgnoreCase("jugar") ? "jugar" : "j/" + m.group(4).substring(2).toUpperCase()) + (m.group(6) == null ? "" : m.group(6));
        return new Address(scheme + "://" + host + (port == null ? "" : ":" + port), host, page);
    }
}

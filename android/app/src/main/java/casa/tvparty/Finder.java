package casa.tvparty;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.URL;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

/** Busca el servidor llamando a las puertas de la red de casa, en el puerto 3000. */
final class Finder {
    interface Found { void at(String origin); }

    static Set<String> hosts() {
        Set<String> out = new LinkedHashSet<>();
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback()) continue;
                for (InetAddress a : Collections.list(n.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || !a.isSiteLocalAddress()) continue;
                    String ip = a.getHostAddress(), net = ip.substring(0, ip.lastIndexOf('.') + 1);
                    for (int i = 1; i < 255; i++) out.add("http://" + net + i + ":3000");
                }
            }
        } catch (Exception e) { /* sin red no hay nada que buscar */ }
        return out;
    }

    static boolean is(String origin, int ms) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(origin + "/mando.webmanifest").openConnection();
            c.setConnectTimeout(ms); c.setReadTimeout(ms * 3); c.setInstanceFollowRedirects(false);
            if (c.getResponseCode() != 200) return false;
            byte[] b = new byte[300]; int n = 0;
            try (InputStream in = c.getInputStream()) { for (int k; n < b.length && (k = in.read(b, n, b.length - n)) > 0;) n += k; }
            String s = new String(b, 0, n, "UTF-8"); return s.contains("Sofarra") || s.contains("TV Party"); // el nombre de antes
        } catch (Exception e) { return false; } finally { if (c != null) c.disconnect(); }
    }

    /** Bloquea hasta terminar: llamar fuera del hilo principal. */
    static void search(String[] known, Found found) {
        for (String s : known) if (!s.isEmpty() && is(s, 2500)) { found.at(s); return; }
        ExecutorService pool = Executors.newFixedThreadPool(48);
        AtomicBoolean any = new AtomicBoolean();
        for (String h : hosts()) pool.execute(() -> { if (is(h, 600)) { any.set(true); found.at(h); } });
        pool.shutdown();
        try { pool.awaitTermination(15, TimeUnit.SECONDS); } catch (InterruptedException e) { pool.shutdownNow(); }
        if (!any.get() && is(MainActivity.OWN, 2500)) found.at(MainActivity.OWN); // en casa no hay ninguno
    }
}

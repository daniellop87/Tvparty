package casa.tvparty;

import java.io.RandomAccessFile;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** La dirección del servidor del que se descargó esta app, apuntada en su bloque de firma (server/stamp.js). */
final class Stamp {
    private static final int ID = 0x54565059;

    /** Devuelve "" si la app no viene de un servidor del juego. */
    static String read(String apk) {
        try (RandomAccessFile f = new RandomAccessFile(apk, "r")) {
            long end = f.length() - 22;
            if (at(f, end, 4).getInt() != 0x06054b50) return "";
            long dir = at(f, end + 16, 4).getInt() & 0xffffffffL;
            byte[] magic = at(f, dir - 16, 16).array();
            if (!new String(magic, "ISO-8859-1").equals("APK Sig Block 42")) return "";
            long size = at(f, dir - 24, 8).getLong();
            if (size < 24 || size > 1 << 20 || size > dir - 8) return "";
            ByteBuffer b = at(f, dir - size, (int) size - 24);
            while (b.remaining() >= 12) {
                long n = b.getLong(); int id = b.getInt();
                if (n < 4 || n - 4 > b.remaining()) return "";
                byte[] data = new byte[(int) n - 4]; b.get(data);
                if (id == ID) { Address a = Address.parse(new String(data, "UTF-8")); return a == null ? "" : a.origin; }
            }
        } catch (Exception e) { /* sin apunte */ }
        return "";
    }

    private static ByteBuffer at(RandomAccessFile f, long from, int n) throws java.io.IOException {
        byte[] b = new byte[n]; f.seek(from); f.readFully(b); return ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN);
    }
}

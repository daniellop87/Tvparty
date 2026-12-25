package casa.tvparty;

import android.app.Activity;
import android.content.Intent;
import com.google.zxing.integration.android.IntentIntegrator;
import com.google.zxing.integration.android.IntentResult;

/** Lee el QR de la tele con la cámara. */
final class Scanner {
    static void open(Activity a) {
        new IntentIntegrator(a).setCaptureActivity(ScanActivity.class).setDesiredBarcodeFormats(IntentIntegrator.QR_CODE).setPrompt("Apunta al QR de la tele").setBeepEnabled(false).setOrientationLocked(true).initiateScan();
    }
    static String read(int request, int result, Intent data) {
        IntentResult r = IntentIntegrator.parseActivityResult(request, result, data);
        return r == null ? null : r.getContents();
    }
}

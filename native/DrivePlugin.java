package co.mtic.f27;

import android.accounts.Account;
import android.accounts.AccountManager;
import android.app.Activity;
import android.content.Intent;

import androidx.activity.ComponentActivity;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.AccountPicker;
import com.google.android.gms.common.api.Scope;

import java.util.Collections;

/** Conexión con Google Drive usando las cuentas Google del teléfono (sin códigos ni secretos). */
@CapacitorPlugin(name = "Drive")
public class DrivePlugin extends Plugin {
    private ActivityResultLauncher<Intent> pickLauncher;
    private ActivityResultLauncher<IntentSenderRequest> consentLauncher;
    private PluginCall pending;
    private Account account;

    @Override
    public void load() {
        ComponentActivity act = getActivity();
        pickLauncher = act.registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), result -> {
            PluginCall call = pending;
            if (call == null) return;
            Intent data = result.getData();
            if (result.getResultCode() != Activity.RESULT_OK || data == null) {
                pending = null;
                call.reject("Se canceló la selección de la cuenta.");
                return;
            }
            String name = data.getStringExtra(AccountManager.KEY_ACCOUNT_NAME);
            String type = data.getStringExtra(AccountManager.KEY_ACCOUNT_TYPE);
            if (name == null) {
                pending = null;
                call.reject("No se recibió la cuenta.");
                return;
            }
            account = new Account(name, type != null ? type : "com.google");
            authorize(call);
        });
        consentLauncher = act.registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), result -> {
            PluginCall call = pending;
            pending = null;
            if (call == null) return;
            try {
                AuthorizationResult ar = Identity.getAuthorizationClient(getActivity())
                        .getAuthorizationResultFromIntent(result.getData());
                done(call, ar);
            } catch (Exception e) {
                call.reject("No se concedió el permiso de Drive: " + e.getMessage());
            }
        });
    }

    @SuppressWarnings("deprecation")
    @PluginMethod
    public void pick(PluginCall call) {
        pending = call;
        Intent i = AccountPicker.newChooseAccountIntent(null, null, new String[]{"com.google"}, true, null, null, null, null);
        pickLauncher.launch(i);
    }

    @PluginMethod
    public void version(PluginCall call) {
        JSObject o = new JSObject();
        try {
            android.content.pm.PackageInfo info = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            o.put("name", info.versionName == null ? "" : info.versionName);
            o.put("code", info.versionCode);
        } catch (Exception e) {
            o.put("name", "");
            o.put("code", 0);
        }
        call.resolve(o);
    }

    @PluginMethod
    public void token(PluginCall call) {
        String email = call.getString("account");
        if (email == null || email.isEmpty()) {
            call.reject("Falta la cuenta.");
            return;
        }
        account = new Account(email, "com.google");
        pending = call;
        authorize(call);
    }

    private void authorize(PluginCall call) {
        AuthorizationRequest request = AuthorizationRequest.builder()
                .setRequestedScopes(Collections.singletonList(new Scope("https://www.googleapis.com/auth/drive.file")))
                .setAccount(account)
                .build();
        Identity.getAuthorizationClient(getActivity()).authorize(request)
                .addOnSuccessListener(ar -> {
                    if (ar.hasResolution() && ar.getPendingIntent() != null) {
                        try {
                            consentLauncher.launch(new IntentSenderRequest.Builder(ar.getPendingIntent().getIntentSender()).build());
                        } catch (Exception e) {
                            pending = null;
                            call.reject("No se pudo abrir la pantalla de permisos: " + e.getMessage());
                        }
                    } else {
                        pending = null;
                        done(call, ar);
                    }
                })
                .addOnFailureListener(e -> {
                    pending = null;
                    call.reject("Google no autorizó la cuenta: " + e.getMessage());
                });
    }

    private void done(PluginCall call, AuthorizationResult ar) {
        String token = ar.getAccessToken();
        if (token == null) {
            call.reject("Google no entregó el acceso.");
            return;
        }
        JSObject o = new JSObject();
        o.put("accessToken", token);
        o.put("account", account != null ? account.name : "");
        call.resolve(o);
    }
}

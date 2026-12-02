package co.mtic.f27;

import android.Manifest;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Looper;
import android.provider.MediaStore;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.OrientationEventListener;
import android.view.ScaleGestureDetector;
import android.view.Surface;
import android.widget.SeekBar;
import androidx.camera.core.Camera;
import androidx.camera.core.FocusMeteringAction;
import androidx.camera.core.MeteringPoint;
import androidx.camera.core.ZoomState;
import androidx.camera.core.ExposureState;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ImageCapture;
import androidx.camera.core.ImageCaptureException;
import androidx.camera.core.Preview;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.view.PreviewView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.exifinterface.media.ExifInterface;

import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.location.FusedLocationProviderClient;
import com.google.android.gms.location.LocationCallback;
import com.google.android.gms.location.LocationRequest;
import com.google.android.gms.location.LocationResult;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;
import com.google.common.util.concurrent.ListenableFuture;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Camara nativa con GPS en vivo. Captura, corrige la orientacion, reduce el tamano,
 * dibuja la marca de agua (IB y sede, coordenadas, fecha y hora de la captura),
 * escribe el GPS en el EXIF y devuelve la ruta del archivo final.
 */
public class CaptureGpsActivity extends AppCompatActivity {

    private static final int REQ_PERMS = 77;
    private static final long MAX_FIX_AGE_MS = 5000L;

    private PreviewView previewView;
    private TextView tvGps;
    private Button btnCapture;
    private Button btnLow;
    private TextView tvMark;
    private Camera camera;
    private Button btnTorch;
    private SeekBar sbZoom;
    private SeekBar sbExp;
    private boolean torchOn = false;
    private int expLower = 0;
    private boolean syncing = false;
    private ScaleGestureDetector scaleDetector;
    private OrientationEventListener oel;
    private final android.os.Handler ticker = new android.os.Handler(Looper.getMainLooper());
    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            refreshUi();
            ticker.postDelayed(this, 1000L);
        }
    };
    private ImageCapture imageCapture;

    private String line1 = "";
    private int maxEdge = 1280;
    private int quality = 88;
    private float minAcc = 30f;
    private boolean gallery = true;

    private Location last;
    private long lastFixAt = 0L;
    private boolean busy = false;
    private boolean cameraStarted = false;

    private FusedLocationProviderClient fused;
    private LocationCallback fusedCb;
    private LocationManager lm;
    private LocationListener lmListener;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Intent in = getIntent();
        line1 = in.getStringExtra("line1") == null ? "" : in.getStringExtra("line1");
        maxEdge = Math.max(320, in.getIntExtra("maxEdge", 1280));
        quality = Math.max(40, Math.min(100, in.getIntExtra("quality", 88)));
        minAcc = in.getFloatExtra("minAcc", 30f);
        gallery = in.getBooleanExtra("gallery", true);
        buildUi();
        if (hasCamera()) {
            startCamera();
        }
        if (!hasCamera() || !hasFineLocation()) {
            ActivityCompat.requestPermissions(this,
                    new String[]{Manifest.permission.CAMERA, Manifest.permission.ACCESS_FINE_LOCATION}, REQ_PERMS);
        }
    }

    private FrameLayout rootView;
    private LinearLayout controls;
    private LinearLayout tools;
    private Button btnCancel;

    private void buildUi() {
        rootView = new FrameLayout(this);
        rootView.setBackgroundColor(Color.BLACK);
        rootView.setFitsSystemWindows(true);
        FrameLayout root = rootView;

        previewView = new PreviewView(this);
        previewView.setScaleType(PreviewView.ScaleType.FIT_CENTER);
        root.addView(previewView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        tvGps = new TextView(this);
        tvGps.setTextColor(Color.WHITE);
        tvGps.setTextSize(10f);
        tvGps.setGravity(Gravity.RIGHT);
        tvGps.setBackgroundColor(Color.argb(120, 0, 0, 0));
        tvGps.setPadding(dp(6), dp(3), dp(6), dp(3));
        tvGps.setText("Buscando se\u00f1al GPS...");
        root.addView(tvGps, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        tvMark = new TextView(this);
        tvMark.setTextColor(Color.WHITE);
        tvMark.setTextSize(13f);
        tvMark.setTypeface(Typeface.DEFAULT_BOLD);
        tvMark.setGravity(Gravity.RIGHT);
        tvMark.setShadowLayer(4f, 0f, 0f, Color.BLACK);
        root.addView(tvMark, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // Controles de la camara: linterna, zoom y luz (exposicion)
        tools = new LinearLayout(this);
        tools.setOrientation(LinearLayout.HORIZONTAL);
        tools.setGravity(Gravity.CENTER_VERTICAL);
        btnTorch = new Button(this);
        btnTorch.setText("\uD83D\uDD26");
        btnTorch.setVisibility(View.GONE);
        btnTorch.setOnClickListener(v -> toggleTorch());
        tools.addView(btnTorch, new LinearLayout.LayoutParams(dp(56), dp(44)));
        TextView lz = new TextView(this);
        lz.setText(" \uD83D\uDD0D ");
        lz.setTextColor(Color.WHITE);
        tools.addView(lz);
        sbZoom = new SeekBar(this);
        sbZoom.setMax(100);
        sbZoom.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar sb, int p, boolean user) {
                if (user && camera != null) camera.getCameraControl().setLinearZoom(p / 100f);
            }

            @Override
            public void onStartTrackingTouch(SeekBar sb) {
            }

            @Override
            public void onStopTrackingTouch(SeekBar sb) {
            }
        });
        tools.addView(sbZoom, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView lx = new TextView(this);
        lx.setText("  \u2600 ");
        lx.setTextColor(Color.WHITE);
        tools.addView(lx);
        sbExp = new SeekBar(this);
        sbExp.setVisibility(View.GONE);
        lx.setVisibility(View.GONE);
        sbExp.setTag(lx);
        sbExp.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar sb, int p, boolean user) {
                if (user && camera != null) camera.getCameraControl().setExposureCompensationIndex(expLower + p);
            }

            @Override
            public void onStartTrackingTouch(SeekBar sb) {
            }

            @Override
            public void onStopTrackingTouch(SeekBar sb) {
            }
        });
        tools.addView(sbExp, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        tools.setBackgroundColor(Color.argb(90, 0, 0, 0));
        root.addView(tools, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // Pellizcar para acercar o alejar; tocar para enfocar
        scaleDetector = new ScaleGestureDetector(this, new ScaleGestureDetector.SimpleOnScaleGestureListener() {
            @Override
            public boolean onScale(ScaleGestureDetector d) {
                if (camera == null) return true;
                ZoomState zs = camera.getCameraInfo().getZoomState().getValue();
                if (zs == null) return true;
                float r = Math.max(zs.getMinZoomRatio(), Math.min(zs.getMaxZoomRatio(), zs.getZoomRatio() * d.getScaleFactor()));
                camera.getCameraControl().setZoomRatio(r);
                return true;
            }
        });
        previewView.setOnTouchListener((v, ev) -> {
            scaleDetector.onTouchEvent(ev);
            if (ev.getAction() == MotionEvent.ACTION_UP && !scaleDetector.isInProgress() && ev.getPointerCount() == 1 && camera != null) {
                try {
                    MeteringPoint pt = previewView.getMeteringPointFactory().createPoint(ev.getX(), ev.getY());
                    camera.getCameraControl().startFocusAndMetering(new FocusMeteringAction.Builder(pt).build());
                } catch (Exception ignore) {
                }
            }
            return true;
        });

        // Controles: cancelar (peque\u00f1o), capturar (redondo) y captura con precisi\u00f3n actual
        controls = new LinearLayout(this);
        controls.setGravity(Gravity.CENTER);

        btnCancel = new Button(this);
        btnCancel.setText("\u2715");
        btnCancel.setTextColor(Color.WHITE);
        btnCancel.setPadding(0, 0, 0, 0);
        android.graphics.drawable.GradientDrawable gc = new android.graphics.drawable.GradientDrawable();
        gc.setShape(android.graphics.drawable.GradientDrawable.OVAL);
        gc.setColor(Color.argb(150, 60, 60, 60));
        btnCancel.setBackground(gc);
        btnCancel.setOnClickListener(v -> {
            setResult(RESULT_CANCELED);
            finish();
        });

        btnCapture = new Button(this);
        btnCapture.setText("");
        btnCapture.setEnabled(false);
        btnCapture.setAlpha(0.4f);
        android.graphics.drawable.GradientDrawable gs = new android.graphics.drawable.GradientDrawable();
        gs.setShape(android.graphics.drawable.GradientDrawable.OVAL);
        gs.setColor(Color.WHITE);
        gs.setStroke(dp(4), Color.argb(200, 120, 120, 120));
        btnCapture.setBackground(gs);
        btnCapture.setOnClickListener(v -> capture());

        btnLow = new Button(this);
        btnLow.setText("Usar precisi\u00f3n actual");
        btnLow.setTextSize(10f);
        btnLow.setAllCaps(false);
        btnLow.setVisibility(View.GONE);
        btnLow.setOnClickListener(v -> capture());

        root.addView(controls, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        applyLayout();
        setContentView(root);
    }

    /** Vertical: controles abajo. Horizontal: columna de controles a la derecha, como la camara de Android. */
    private void applyLayout() {
        if (rootView == null) return;
        boolean land = getResources().getConfiguration().orientation == android.content.res.Configuration.ORIENTATION_LANDSCAPE;
        int col = dp(100);
        FrameLayout.LayoutParams c, t, m, g;
        if (land) {
            controls.setOrientation(LinearLayout.VERTICAL);
            // en vertical de pantalla: cancelar arriba, captura al centro, bajo
            c = new FrameLayout.LayoutParams(col, ViewGroup.LayoutParams.MATCH_PARENT, Gravity.END);
            t = new FrameLayout.LayoutParams(dp(300), ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.START);
            t.setMargins(dp(12), 0, 0, dp(8));
            m = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.END);
            m.setMargins(0, 0, col + dp(8), dp(8));
            g = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.END);
            g.setMargins(0, dp(6), col + dp(8), 0);
        } else {
            controls.setOrientation(LinearLayout.HORIZONTAL);
            c = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM);
            c.setMargins(0, 0, 0, dp(16));
            t = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM);
            t.setMargins(dp(8), 0, dp(8), dp(104));
            m = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.END);
            m.setMargins(0, 0, dp(12), dp(160));
            g = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.END);
            g.setMargins(0, dp(6), dp(8), 0);
        }
        controls.removeAllViews();
        LinearLayout.LayoutParams lpc = new LinearLayout.LayoutParams(dp(66), dp(66));
        lpc.setMargins(dp(16), dp(8), dp(16), dp(8));
        LinearLayout.LayoutParams lpx = new LinearLayout.LayoutParams(dp(40), dp(40));
        LinearLayout.LayoutParams lpl = new LinearLayout.LayoutParams(dp(84), dp(40));
        if (land) {
            controls.addView(btnLow, lpl);
            controls.addView(btnCapture, lpc);
            controls.addView(btnCancel, lpx);
        } else {
            controls.addView(btnCancel, lpx);
            controls.addView(btnCapture, lpc);
            controls.addView(btnLow, lpl);
        }
        controls.setLayoutParams(c);
        tools.setLayoutParams(t);
        tvMark.setLayoutParams(m);
        tvGps.setLayoutParams(g);
    }

    @Override
    public void onConfigurationChanged(@NonNull android.content.res.Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        applyLayout();
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private boolean hasCamera() {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean hasFineLocation() {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != REQ_PERMS) return;
        if (!hasCamera()) {
            Toast.makeText(this, "Se necesita el permiso de c\u00e1mara", Toast.LENGTH_LONG).show();
            setResult(RESULT_CANCELED);
            finish();
            return;
        }
        startCamera();
        if (hasFineLocation()) {
            startLocation();
        } else {
            tvGps.setText("Sin permiso de ubicaci\u00f3n precisa. Act\u00edvalo en los ajustes de la app.");
        }
    }

    @Override
    protected void onStart() {
        super.onStart();
        if (hasFineLocation()) startLocation();
        if (oel == null) {
            oel = new OrientationEventListener(this) {
                @Override
                public void onOrientationChanged(int deg) {
                    if (deg == OrientationEventListener.ORIENTATION_UNKNOWN || imageCapture == null) return;
                    int rot = (deg >= 315 || deg < 45) ? Surface.ROTATION_0
                            : deg < 135 ? Surface.ROTATION_270
                            : deg < 225 ? Surface.ROTATION_180 : Surface.ROTATION_90;
                    imageCapture.setTargetRotation(rot);
                }
            };
        }
        if (oel.canDetectOrientation()) oel.enable();
    }

    @Override
    protected void onStop() {
        if (oel != null) oel.disable();
        stopLocation();
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        stopLocation();
        worker.shutdown();
        super.onDestroy();
    }

    private void startCamera() {
        if (cameraStarted) return;
        cameraStarted = true;
        final ListenableFuture<ProcessCameraProvider> future = ProcessCameraProvider.getInstance(this);
        future.addListener(() -> {
            try {
                ProcessCameraProvider provider = future.get();
                Preview preview = new Preview.Builder().setTargetAspectRatio(androidx.camera.core.AspectRatio.RATIO_4_3).build();
                preview.setSurfaceProvider(previewView.getSurfaceProvider());
                imageCapture = new ImageCapture.Builder()
                        .setTargetAspectRatio(androidx.camera.core.AspectRatio.RATIO_4_3)
                        .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
                        .build();
                provider.unbindAll();
                camera = provider.bindToLifecycle(this, CameraSelector.DEFAULT_BACK_CAMERA, preview, imageCapture);
                setupControls();
            } catch (Exception e) {
                cameraStarted = false;
                Toast.makeText(this, "No se pudo iniciar la c\u00e1mara: " + e.getMessage(), Toast.LENGTH_LONG).show();
            }
        }, ContextCompat.getMainExecutor(this));
    }

    private void setupControls() {
        if (camera == null) return;
        try {
            if (camera.getCameraInfo().hasFlashUnit()) btnTorch.setVisibility(View.VISIBLE);
            camera.getCameraInfo().getZoomState().observe(this, zs -> {
                syncing = true;
                sbZoom.setProgress(Math.round(zs.getLinearZoom() * 100f));
                syncing = false;
            });
            ExposureState es = camera.getCameraInfo().getExposureState();
            if (es.isExposureCompensationSupported()) {
                expLower = es.getExposureCompensationRange().getLower();
                sbExp.setMax(es.getExposureCompensationRange().getUpper() - expLower);
                sbExp.setProgress(es.getExposureCompensationIndex() - expLower);
                sbExp.setVisibility(View.VISIBLE);
                ((View) sbExp.getTag()).setVisibility(View.VISIBLE);
            }
        } catch (Exception ignore) {
        }
    }

    private void toggleTorch() {
        if (camera == null) return;
        torchOn = !torchOn;
        camera.getCameraControl().enableTorch(torchOn);
        btnTorch.setAlpha(torchOn ? 1f : 0.6f);
        btnTorch.setText(torchOn ? "\uD83D\uDD26\u2713" : "\uD83D\uDD26");
    }

    private void startLocation() {
        if (fusedCb != null || lmListener != null) return;
        try {
            if (GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(this) == ConnectionResult.SUCCESS) {
                fused = LocationServices.getFusedLocationProviderClient(this);
                LocationRequest req = new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 1000L)
                        .setMinUpdateIntervalMillis(500L)
                        .setWaitForAccurateLocation(false)
                        .build();
                fusedCb = new LocationCallback() {
                    @Override
                    public void onLocationResult(@NonNull LocationResult result) {
                        Location l = result.getLastLocation();
                        if (l != null) onFix(l);
                    }
                };
                fused.requestLocationUpdates(req, fusedCb, Looper.getMainLooper());
            }
        } catch (SecurityException | IllegalArgumentException e) {
            tvGps.setText("No se pudo iniciar el GPS: " + e.getMessage());
        }
        try {
            // GPS puro, en paralelo al proveedor combinado
            lm = (LocationManager) getSystemService(LOCATION_SERVICE);
            lmListener = new LocationListener() {
                @Override
                public void onLocationChanged(@NonNull Location l) {
                    onFix(l);
                }

                @Override
                public void onProviderEnabled(@NonNull String provider) {
                }

                @Override
                public void onProviderDisabled(@NonNull String provider) {
                }

                @Override
                public void onStatusChanged(String provider, int status, Bundle extras) {
                }
            };
            if (lm.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000L, 0f, lmListener, Looper.getMainLooper());
            }
        } catch (SecurityException | IllegalArgumentException e) {
            if (fusedCb == null) tvGps.setText("No se pudo iniciar el GPS: " + e.getMessage());
        }
        ticker.removeCallbacks(tick);
        ticker.post(tick);
    }

    private void stopLocation() {
        ticker.removeCallbacks(tick);
        if (fused != null && fusedCb != null) {
            fused.removeLocationUpdates(fusedCb);
        }
        fused = null;
        fusedCb = null;
        if (lm != null && lmListener != null) {
            lm.removeUpdates(lmListener);
        }
        lm = null;
        lmListener = null;
    }

    private long fixAgeMs(Location l) {
        return Math.max(0L, (android.os.SystemClock.elapsedRealtimeNanos() - l.getElapsedRealtimeNanos()) / 1000000L);
    }

    /** Acepta solo ubicaciones recientes y conserva la mas reciente/precisa entre proveedores. */
    private void onFix(Location l) {
        if (fixAgeMs(l) > MAX_FIX_AGE_MS) return;
        if (last != null) {
            long dt = (l.getElapsedRealtimeNanos() - last.getElapsedRealtimeNanos()) / 1000000L;
            boolean older = dt < 0;
            boolean muchWorse = l.getAccuracy() > last.getAccuracy() * 1.5f + 3f && fixAgeMs(last) < 3000L;
            if (older || muchWorse) return;
        }
        last = l;
        lastFixAt = System.currentTimeMillis() - fixAgeMs(l);
        refreshUi();
    }

    private boolean fresh() {
        return last != null && System.currentTimeMillis() - lastFixAt <= MAX_FIX_AGE_MS;
    }

    /** Refresca textos, marca de agua en vivo y estado de los botones (cada fix y cada segundo). */
    private void refreshUi() {
        if (tvGps == null) return;
        boolean ok = fresh();
        boolean good = ok && last.getAccuracy() <= minAcc;
        if (last == null) {
            tvGps.setText("Buscando se\u00f1al GPS...");
            tvMark.setText(line1 + "\n" + new SimpleDateFormat("dd/MM/yyyy HH:mm:ss", Locale.US).format(new Date()));
        } else if (!ok) {
            tvGps.setText("Ubicaci\u00f3n desactualizada. Esperando nueva se\u00f1al GPS...");
            tvMark.setText(line1 + "\nSin ubicaci\u00f3n reciente\n" + new SimpleDateFormat("dd/MM/yyyy HH:mm:ss", Locale.US).format(new Date()));
        } else {
            tvGps.setText(String.format(Locale.US, "GPS: %.6f, %.6f   precisi\u00f3n \u00b1%.0f m%s",
                    last.getLatitude(), last.getLongitude(), last.getAccuracy(), good ? "" : "  (mejorando...)"));
            tvMark.setText(line1 + "\n"
                    + String.format(Locale.US, "%.6f, %.6f", last.getLatitude(), last.getLongitude()) + "\n"
                    + String.format(Locale.US, "Precisi\u00f3n \u00b1%.0f m", last.getAccuracy()) + "\n"
                    + new SimpleDateFormat("dd/MM/yyyy HH:mm:ss", Locale.US).format(new Date()));
        }
        if (!busy && btnCapture != null) {
            btnCapture.setEnabled(good);
            btnCapture.setAlpha(good ? 1f : 0.4f);
            btnLow.setVisibility(ok && !good ? View.VISIBLE : View.GONE);
        }
    }

    private void setBusy(boolean b) {
        busy = b;
        btnCapture.setEnabled(!b && fresh() && last.getAccuracy() <= minAcc);
        btnLow.setEnabled(!b);
        btnCapture.setAlpha(b ? 0.4f : 1f);
    }

    private void capture() {
        if (busy || imageCapture == null) return;
        if (!fresh()) {
            Toast.makeText(this, "La ubicaci\u00f3n no est\u00e1 actualizada. Espera un momento.", Toast.LENGTH_SHORT).show();
            return;
        }
        setBusy(true);
        if (fused != null && hasFineLocation()) {
            // Pide una ubicacion nueva al momento de capturar (maximo 2,5 s)
            final boolean[] done = {false};
            final com.google.android.gms.tasks.CancellationTokenSource cts = new com.google.android.gms.tasks.CancellationTokenSource();
            final Runnable go = () -> {
                if (done[0]) return;
                done[0] = true;
                cts.cancel();
                if (!fresh()) {
                    setBusy(false);
                    Toast.makeText(this, "La ubicaci\u00f3n no est\u00e1 actualizada. Espera un momento.", Toast.LENGTH_SHORT).show();
                    return;
                }
                shoot();
            };
            ticker.postDelayed(go, 2500L);
            try {
                fused.getCurrentLocation(new com.google.android.gms.location.CurrentLocationRequest.Builder()
                        .setPriority(Priority.PRIORITY_HIGH_ACCURACY)
                        .setMaxUpdateAgeMillis(0L)
                        .setDurationMillis(2500L)
                        .build(), cts.getToken())
                        .addOnSuccessListener(l -> {
                            if (l != null && !done[0]) onFix(l);
                            ticker.removeCallbacks(go);
                            go.run();
                        })
                        .addOnFailureListener(e -> {
                            ticker.removeCallbacks(go);
                            go.run();
                        });
            } catch (SecurityException e) {
                ticker.removeCallbacks(go);
                go.run();
            }
        } else {
            shoot();
        }
    }

    private void shoot() {
        final long captureTime = System.currentTimeMillis();
        final Location loc = new Location(last);
        final File raw = new File(getCacheDir(), "raw_" + captureTime + ".jpg");
        imageCapture.takePicture(new ImageCapture.OutputFileOptions.Builder(raw).build(),
                ContextCompat.getMainExecutor(this),
                new ImageCapture.OnImageSavedCallback() {
                    @Override
                    public void onImageSaved(@NonNull ImageCapture.OutputFileResults results) {
                        worker.execute(() -> process(raw, loc, captureTime));
                    }

                    @Override
                    public void onError(@NonNull ImageCaptureException exception) {
                        setBusy(false);
                        Toast.makeText(CaptureGpsActivity.this,
                                "Error de captura: " + exception.getMessage(), Toast.LENGTH_LONG).show();
                    }
                });
    }

    private void process(final File raw, final Location loc, final long time) {
        try {
            String path = raw.getAbsolutePath();
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            BitmapFactory.decodeFile(path, o);
            int srcMax = Math.max(o.outWidth, o.outHeight);
            int sample = 1;
            while (srcMax / (sample * 2) >= maxEdge) sample *= 2;
            o.inJustDecodeBounds = false;
            o.inSampleSize = sample;
            o.inPreferredConfig = Bitmap.Config.ARGB_8888;
            Bitmap bmp = BitmapFactory.decodeFile(path, o);
            if (bmp == null) throw new IllegalStateException("No se pudo leer la foto capturada");

            int orientation = new ExifInterface(path).getAttributeInt(
                    ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
            float degrees = 0f;
            if (orientation == ExifInterface.ORIENTATION_ROTATE_90) degrees = 90f;
            else if (orientation == ExifInterface.ORIENTATION_ROTATE_180) degrees = 180f;
            else if (orientation == ExifInterface.ORIENTATION_ROTATE_270) degrees = 270f;

            float scale = Math.min(1f, (float) maxEdge / Math.max(bmp.getWidth(), bmp.getHeight()));
            Matrix m = new Matrix();
            if (degrees != 0f) m.postRotate(degrees);
            if (scale < 1f) m.postScale(scale, scale);
            Bitmap out = bmp;
            if (!m.isIdentity()) {
                out = Bitmap.createBitmap(bmp, 0, 0, bmp.getWidth(), bmp.getHeight(), m, true);
                if (out != bmp) bmp.recycle();
            }
            Bitmap mut = out;
            if (!out.isMutable()) {
                mut = out.copy(Bitmap.Config.ARGB_8888, true);
                if (mut != out) out.recycle();
            }
            if (mut == null) throw new IllegalStateException("No hay memoria suficiente para procesar la foto");

            drawWatermark(mut, loc, time);

            File fin = new File(getCacheDir(), "gps_" + time + ".jpg");
            try (FileOutputStream fo = new FileOutputStream(fin)) {
                mut.compress(Bitmap.CompressFormat.JPEG, quality, fo);
            }
            final int w = mut.getWidth();
            final int h = mut.getHeight();
            mut.recycle();

            ExifInterface ex = new ExifInterface(fin.getAbsolutePath());
            ex.setGpsInfo(loc);
            String exifDate = new SimpleDateFormat("yyyy:MM:dd HH:mm:ss", Locale.US).format(new Date(time));
            ex.setAttribute(ExifInterface.TAG_DATETIME_ORIGINAL, exifDate);
            ex.setAttribute(ExifInterface.TAG_DATETIME, exifDate);
            ex.saveAttributes();

            if (gallery && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                try {
                    saveToGallery(fin, time);
                } catch (Exception ignored) {
                    // la copia en galeria es opcional
                }
            }
            raw.delete();

            boolean mock = Build.VERSION.SDK_INT >= 31 ? loc.isMock() : loc.isFromMockProvider();
            final Intent res = new Intent();
            res.putExtra("path", fin.getAbsolutePath());
            res.putExtra("w", w);
            res.putExtra("h", h);
            res.putExtra("lat", loc.getLatitude());
            res.putExtra("lon", loc.getLongitude());
            res.putExtra("acc", loc.getAccuracy());
            res.putExtra("time", time);
            res.putExtra("mock", mock);
            runOnUiThread(() -> {
                setResult(RESULT_OK, res);
                finish();
            });
        } catch (Throwable e) {
            final String msg = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
            runOnUiThread(() -> {
                setBusy(false);
                Toast.makeText(CaptureGpsActivity.this, "No se pudo procesar la foto: " + msg, Toast.LENGTH_LONG).show();
            });
        }
    }

    private void drawWatermark(Bitmap bmp, Location loc, long time) {
        Canvas canvas = new Canvas(bmp);
        int w = bmp.getWidth();
        int h = bmp.getHeight();
        String[] lines = new String[]{
                line1,
                String.format(Locale.US, "%.6f, %.6f", loc.getLatitude(), loc.getLongitude()),
                new SimpleDateFormat("dd/MM/yyyy HH:mm:ss", Locale.US).format(new Date(time))
        };
        float fs = Math.max(12f, Math.max(w, h) / 40f);
        Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
        fill.setColor(Color.WHITE);
        fill.setTypeface(Typeface.DEFAULT_BOLD);
        fill.setTextAlign(Paint.Align.RIGHT);
        Paint stroke = new Paint(fill);
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setColor(Color.argb(217, 0, 0, 0));
        stroke.setStrokeJoin(Paint.Join.ROUND);
        for (int i = 0; i < lines.length; i++) {
            String text = lines[i];
            float size = fs;
            fill.setTextSize(size);
            while (fill.measureText(text) > w - fs && size > fs * 0.5f) {
                size -= 1f;
                fill.setTextSize(size);
            }
            stroke.setTextSize(size);
            stroke.setStrokeWidth(size / 5f);
            float y = h - fs / 2f - (lines.length - 1 - i) * fs * 1.2f - fill.descent();
            canvas.drawText(text, w - fs / 2f, y, stroke);
            canvas.drawText(text, w - fs / 2f, y, fill);
        }
    }

    private void saveToGallery(File f, long time) throws Exception {
        ContentValues v = new ContentValues();
        v.put(MediaStore.Images.Media.DISPLAY_NAME, "MinTIC_" + time + ".jpg");
        v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
        v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/MinTIC");
        v.put(MediaStore.Images.Media.IS_PENDING, 1);
        Uri uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
        if (uri == null) return;
        try (OutputStream os = getContentResolver().openOutputStream(uri); InputStream in = new FileInputStream(f)) {
            if (os == null) return;
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
        }
        v.clear();
        v.put(MediaStore.Images.Media.IS_PENDING, 0);
        getContentResolver().update(uri, v, null, null);
    }
}

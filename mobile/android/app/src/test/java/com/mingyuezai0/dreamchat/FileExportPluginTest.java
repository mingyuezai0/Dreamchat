package com.mingyuezai0.dreamchat;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Looper;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.ServiceWorkerWebSettings;

import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;

import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.Implementation;
import org.robolectric.annotation.Implements;
import org.robolectric.fakes.BaseCursor;
import org.robolectric.shadows.ShadowWebView;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

@RunWith(RobolectricTestRunner.class)
@Config(shadows = FileExportPluginTest.Workers.class)
public class FileExportPluginTest {
    // Robolectric has no system WebView provider. Ignore only its service worker hook.
    @Implements(ServiceWorkerController.class)
    public static class Workers {
        @Implementation protected static ServiceWorkerController getInstance() {
            return new ServiceWorkerController() {
                @Override public void setServiceWorkerClient(ServiceWorkerClient client) {}
                @Override public ServiceWorkerWebSettings getServiceWorkerWebSettings() { return null; }
            };
        }
    }

    private static final Uri TARGET = Uri.parse("content://test/selected-folder/backup.json");
    private ActivityController<MainActivity> controller;
    private MainActivity activity;
    private FileExportPlugin plugin;

    private static class Call extends PluginCall {
        final CountDownLatch finished = new CountDownLatch(1);
        JSObject result;
        String error;

        Call(String name, String data) {
            super(null, "FileExport", name, "save", new JSObject().put("name", name).put("data", data));
        }

        @Override public void resolve(JSObject response) { result = response; finished.countDown(); }
        @Override public void reject(String message) { error = message; finished.countDown(); }
    }

    @Before public void setup() {
        PackageInfo webView = new PackageInfo();
        webView.packageName = "com.google.android.webview";
        webView.versionName = "140.0";
        ShadowWebView.setCurrentWebViewPackage(webView);
        controller = Robolectric.buildActivity(MainActivity.class).setup();
        activity = controller.get();
        assertEquals("https", activity.getBridge().getScheme());
        assertEquals("localhost", activity.getBridge().getHost());
        assertTrue(activity.getBridge().getWebView().getSettings().getDomStorageEnabled());
        plugin = (FileExportPlugin) activity.getBridge().getPlugin("FileExport").getInstance();
    }

    @After public void teardown() {
        if (controller != null) controller.close();
    }

    private Intent start(Call call) {
        plugin.save(call);
        shadowOf(Looper.getMainLooper()).idle();
        assertNull(call.error);
        assertNull(call.result);
        assertFalse(call.getData().has("data")); // 保存 Activity 状态时不能携带聊天正文
        Intent intent = shadowOf(activity).getNextStartedActivityForResult().intent;
        assertEquals(Intent.ACTION_CREATE_DOCUMENT, intent.getAction());
        assertTrue(intent.hasCategory(Intent.CATEGORY_OPENABLE));
        assertEquals(call.getString("name"), intent.getStringExtra(Intent.EXTRA_TITLE));
        return intent;
    }

    private void select(Call call, Intent request) throws InterruptedException {
        shadowOf(activity).receiveResult(request, Activity.RESULT_OK, new Intent().setData(TARGET));
        assertTrue(call.finished.await(5, TimeUnit.SECONDS));
    }

    @Test public void saveLargeBackupToSelectedDocument() throws Exception {
        String data = new JSObject().put("memory", "码头见🌙".repeat(120000)).toString();
        Call call = new Call("梦语-记忆-测试.json", data);
        Intent request = start(call);
        assertEquals("application/json", request.getType());
        File folder = Files.createTempDirectory(activity.getCacheDir().toPath(), "chosen-").toFile();
        File file = new File(folder, "另存的记忆.json");
        shadowOf(activity.getContentResolver()).registerOutputStream(TARGET, new FileOutputStream(file));
        shadowOf(activity.getContentResolver()).setCursor(TARGET, new BaseCursor() {
            @Override public boolean moveToFirst() { return true; }
            @Override public String getString(int index) { return "另存的记忆.json"; }
        });
        select(call, request);
        assertNull(call.error);
        assertArrayEquals(data.getBytes(StandardCharsets.UTF_8), Files.readAllBytes(file.toPath()));
        assertTrue(call.result.getBoolean("saved"));
        assertEquals("另存的记忆.json", call.result.getString("name"));
    }

    @Test public void cancelAndRetryWithoutMixingExports() throws Exception {
        Call first = new Call("第一份.json", "{}");
        Intent request = start(first);
        Call duplicate = new Call("重复请求.json", "{}");
        plugin.save(duplicate);
        shadowOf(Looper.getMainLooper()).idle();
        assertNotNull(duplicate.error);
        shadowOf(activity).receiveResult(request, Activity.RESULT_CANCELED, null);
        assertTrue(first.result.getBoolean("cancelled"));
        assertFalse(first.result.has("saved"));
        Call retry = new Call("角色卡.png", "iVBORw==");
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        shadowOf(activity.getContentResolver()).registerOutputStream(TARGET, out);
        select(retry, start(retry));
        assertArrayEquals(new byte[]{(byte) 137, 80, 78, 71}, out.toByteArray());
    }

    @Test public void failedCloseNeverReportsSuccess() throws Exception {
        Call call = new Call("故事.json", "{}");
        shadowOf(activity.getContentResolver()).registerOutputStream(TARGET, new ByteArrayOutputStream() {
            @Override public void close() throws IOException { throw new IOException("disk full"); }
        });
        select(call, start(call));
        assertNull(call.result);
        assertNotNull(call.error);
    }
}

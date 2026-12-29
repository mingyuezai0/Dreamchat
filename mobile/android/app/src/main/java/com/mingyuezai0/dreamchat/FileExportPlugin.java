package com.mingyuezai0.dreamchat;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** 只写入用户在系统「另存为」界面授权的单个文件。 */
@CapacitorPlugin(name = "FileExport")
public class FileExportPlugin extends Plugin {
    // 只在主线程交接，避免并发请求把其他会话写入本次选择的文件。
    private byte[] pending;

    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name", "");
        // Capacitor 会把启动 Activity 的参数复制到 Bundle。大备份不能进入系统保存状态。
        Object data = call.getData().remove("data");
        if (!(data instanceof String) || ((String) data).isEmpty() || name.contains("/") || name.contains("\\")) {
            call.reject("导出内容或文件名无效。");
            return;
        }
        String mime;
        if (name.endsWith(".json")) mime = "application/json";
        else if (name.endsWith(".png")) mime = "image/png";
        else if (name.endsWith(".md")) mime = "text/markdown";
        else if (name.endsWith(".txt")) mime = "text/plain";
        else {
            call.reject("不支持的导出格式。");
            return;
        }
        final byte[] bytes;
        try {
            bytes = mime.equals("image/png") ? Base64.decode((String) data, Base64.DEFAULT)
                    : ((String) data).getBytes(StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            call.reject("图片数据无效。");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(mime)
                .putExtra(Intent.EXTRA_TITLE, name);
        getBridge().executeOnMainThread(() -> {
            if (pending != null) {
                call.reject("请先完成上一次导出。");
                return;
            }
            pending = bytes;
            try {
                startActivityForResult(call, intent, "documentChosen");
            } catch (RuntimeException e) {
                pending = null;
                call.reject("无法打开系统文件选择器，请检查文件管理应用是否可用。");
            }
        });
    }

    @ActivityCallback
    private void documentChosen(PluginCall call, ActivityResult result) {
        byte[] bytes = pending;
        pending = null;
        if (call == null) return;
        if (result.getResultCode() == Activity.RESULT_CANCELED) {
            call.resolve(new JSObject().put("cancelled", true));
            return;
        }
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null || bytes == null ||
                !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) {
            call.reject("未取得可写文件，请重新导出。");
            return;
        }
        execute(() -> {
            ContentResolver resolver = getContext().getContentResolver();
            try (OutputStream out = resolver.openOutputStream(uri, "wt")) {
                if (out == null) throw new IOException("No output stream");
                out.write(bytes);
                out.flush();
            } catch (IOException | RuntimeException e) {
                call.reject("写入失败，请检查剩余空间或改选其他文件夹后重试。");
                return;
            }
            // 用户可以改名，系统也可能为重名文件自动加序号。
            JSObject saved = new JSObject().put("saved", true);
            try (Cursor cursor = resolver.query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                if (cursor != null && cursor.moveToFirst()) saved.put("name", cursor.getString(0));
            } catch (RuntimeException ignored) {
                // 部分文档提供方只允许写入，无法查询最终名称。
            }
            call.resolve(saved);
        });
    }
}

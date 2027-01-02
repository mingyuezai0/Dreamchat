package com.mingyuezai0.dreamchat;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.WebView;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ThemeBarsPlugin.class);
        registerPlugin(FileExportPlugin.class);
        registerPlugin(PublicPagePlugin.class);
        super.onCreate(savedInstanceState);
        Window window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, false);
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setStatusBarContrastEnforced(false);
            window.setNavigationBarContrastEnforced(false);
        }
        // 仅为刘海和系统条预留空间。键盘遮挡交给输入区处理，不平移整个 WebView。
        WebView web = getBridge().getWebView();
        View host = (View) web.getParent();
        ViewCompat.setOnApplyWindowInsetsListener(host, (view, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            int ime = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom;
            float density = getResources().getDisplayMetrics().density;
            int overlap = Math.round(Math.max(0, ime - bars.bottom) / density);
            web.evaluateJavascript("window.setKeyboardInset && window.setKeyboardInset(" + overlap + ")", null);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(host);
    }
}

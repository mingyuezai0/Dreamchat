package com.mingyuezai0.dreamchat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;

/** Read a bounded public HTTPS result without cookies, credentials, redirects or a WebView. */
@CapacitorPlugin(name = "PublicPage")
public class PublicPagePlugin extends Plugin {
    private static final int LIMIT = 1500000;

    private final ExecutorService readers = Executors.newFixedThreadPool(2);

    @Override protected void handleOnDestroy() { readers.shutdownNow(); }

    @PluginMethod public void read(PluginCall call) {
        String raw = call.getString("url", "");
        readers.execute(() -> {
            try {
                call.resolve(new JSObject().put("body", load(raw)));
            } catch (Exception e) {
                call.reject("网页暂时无法读取");
            }
        });
    }

    static boolean isPublic(InetAddress addr) {
        if (!(addr instanceof Inet4Address) || addr.isSiteLocalAddress() || addr.isLoopbackAddress()
                || addr.isLinkLocalAddress() || addr.isAnyLocalAddress() || addr.isMulticastAddress()) return false;
        byte[] ip = addr.getAddress();
        int a = ip[0]&255, b = ip[1]&255, c = ip[2]&255;
        return a > 0 && a < 224 && !(a == 100 && b >= 64 && b < 128)
            && !(a == 192 && ((b == 0 && (c == 0 || c == 2)) || (b == 88 && c == 99)))
            && !(a == 198 && (b == 18 || b == 19 || (b == 51 && c == 100)))
            && !(a == 203 && b == 0 && c == 113);
    }

    private static String load(String raw) throws IOException {
        if (raw.length() > 2048) throw new IOException();
        URI uri = URI.create(URI.create(raw).toASCIIString());
        String host = uri.getHost();
        if (!"https".equals(uri.getScheme()) || host == null || !host.matches("[A-Za-z0-9.-]+\\.[A-Za-z]{2,}")
                || uri.getUserInfo() != null || uri.getPort() != -1) throw new IOException();
        InetAddress address = null;
        for (InetAddress candidate : InetAddress.getAllByName(host)) {
            if (!(candidate instanceof Inet4Address)) continue;
            if (!isPublic(candidate)) throw new IOException();
            if (address == null) address = candidate;
        }
        if (address == null) throw new IOException();
        // Connect to the checked address, while preserving the original host for TLS/SNI.
        try (Socket rawSocket = new Socket()) {
            rawSocket.connect(new InetSocketAddress(address, 443), 3000);
            rawSocket.setSoTimeout(3500);
            SSLSocketFactory factory = HttpsURLConnection.getDefaultSSLSocketFactory();
            try (SSLSocket tls = (SSLSocket) factory.createSocket(rawSocket, host, 443, true)) {
                tls.setSoTimeout(3500);
                tls.startHandshake();
                if (!HttpsURLConnection.getDefaultHostnameVerifier().verify(host, tls.getSession())) throw new IOException();
                String path = uri.getRawPath().isEmpty() ? "/" : uri.getRawPath();
                if (uri.getRawQuery() != null) path += "?" + uri.getRawQuery();
                String request = "GET " + path + " HTTP/1.1\r\nHost: " + host
                        + "\r\nUser-Agent: Dreamchat/0.5.3 (Web reader)\r\nAccept: text/html, text/plain"
                        + "\r\nAccept-Encoding: identity\r\nConnection: close\r\n\r\n";
                tls.getOutputStream().write(request.getBytes(StandardCharsets.US_ASCII));
                return readResponse(new BufferedInputStream(tls.getInputStream()));
            }
        }
    }

    private static String line(InputStream input) throws IOException {
        StringBuilder s = new StringBuilder();
        while (s.length() < 8192) {
            int c = input.read();
            if (c == -1) throw new IOException();
            if (c == '\n') return s.toString();
            if (c != '\r') s.append((char)c);
        }
        throw new IOException();
    }

    static String readResponse(InputStream input) throws IOException {
        if (!line(input).matches("HTTP/1\\.[01] 200( .*)?")) throw new IOException();
        boolean chunked = false;
        String type = "";
        int length = -1, headers = 0;
        for (String s; !(s = line(input).toLowerCase(Locale.ROOT)).isEmpty();) {
            if (++headers > 100) throw new IOException();
            if (s.startsWith("content-type:")) type = s.substring(13).trim();
            if (s.startsWith("content-length:")) length = Integer.parseInt(s.substring(15).trim());
            if (s.startsWith("transfer-encoding:")) chunked = s.contains("chunked");
            if (s.startsWith("content-encoding:") && !s.endsWith("identity")) throw new IOException();
        }
        if (length > LIMIT || !(type.startsWith("text/html") || type.startsWith("text/plain"))) throw new IOException();
        ByteArrayOutputStream body = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        long deadline = System.nanoTime() + 4500000000L;
        for (int i=0; i<8192; i++) {
            int left = chunked ? Integer.parseInt(line(input).split(";",2)[0].trim(),16) : length;
            if (left == 0) break;
            if ((chunked && left < 0) || left > LIMIT - body.size()) throw new IOException();
            while (left != 0) {
                if (System.nanoTime() > deadline) throw new IOException();
                int n = input.read(buffer,0,left < 0 ? buffer.length : Math.min(buffer.length,left));
                if (n < 0) { if (left > 0) throw new IOException(); break; }
                if (body.size() + n > LIMIT) throw new IOException();
                body.write(buffer,0,n);
                if (left > 0) left -= n;
            }
            if (!chunked) break;
            if (!line(input).isEmpty() || i == 8191) throw new IOException();
        }
        Charset charset = type.contains("gb") ? Charset.forName("GB18030") : StandardCharsets.UTF_8;
        return new String(body.toByteArray(), charset);
    }
}

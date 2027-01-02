package com.mingyuezai0.dreamchat;

import static org.junit.Assert.*;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import org.junit.Test;

public class PublicPagePluginTest {
    private String read(String s) throws IOException {
        return PublicPagePlugin.readResponse(new ByteArrayInputStream(s.getBytes(StandardCharsets.UTF_8)));
    }
    @Test public void publicAddressesOnly() throws Exception {
        for (String ip : new String[]{"127.0.0.1","169.254.169.254","10.1.2.3","192.168.0.1","100.64.2.2","::1","198.18.1.1"}) {
            assertFalse(PublicPagePlugin.isPublic(InetAddress.getByName(ip)));
        }
        assertTrue(PublicPagePlugin.isPublic(InetAddress.getByName("1.1.1.1")));
    }
    @Test public void readUnicodeAndChunked() throws Exception {
        String head="HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=UTF-8\r\n";
        assertEquals("故宫",read(head+"Content-Length: 6\r\n\r\n故宫"));
        assertEquals("开放时间",read(head+"Transfer-Encoding: chunked\r\n\r\n6\r\n开放\r\n6\r\n时间\r\n0\r\n\r\n"));
    }
    @Test public void rejectRedirectBinaryAndLargeResponse() {
        for (String response : new String[]{"HTTP/1.1 302 Found\r\nLocation: https://example.org/\r\n\r\n",
                "HTTP/1.1 200 OK\r\nContent-Type: application/octet-stream\r\n\r\nbody",
                "HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nContent-Length: 5000000\r\n\r\n"}) {
            assertThrows(IOException.class,()->read(response));
        }
    }
}

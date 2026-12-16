package com.isteer.connect.service;

import com.isteer.connect.config.AppProperties;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

@Service
@ConditionalOnProperty(name = "app.storage.type", havingValue = "local", matchIfMissing = true)
public class LocalStorage implements StorageService {
    private final Path root;
    private final String base;

    public LocalStorage(AppProperties props) throws Exception {
        this.root = Path.of(props.storage().localDir()).toAbsolutePath().normalize();
        Files.createDirectories(root);
        String b = props.storage().publicBaseUrl();
        this.base = (b == null || b.isBlank()) ? "/files" : b.replaceAll("/$", "");
    }

    @Override
    public String store(String key, InputStream data, long size, String contentType) throws Exception {
        Path target = root.resolve(key).normalize();
        if (!target.startsWith(root)) throw new IllegalArgumentException("Bad key");
        Files.createDirectories(target.getParent());
        Files.copy(data, target, StandardCopyOption.REPLACE_EXISTING);
        return base + "/" + key;
    }

    @Override
    public void delete(String url) {
        if (url == null || !url.startsWith(base + "/")) return;
        try { Files.deleteIfExists(root.resolve(url.substring(base.length() + 1)).normalize()); } catch (Exception ignored) { }
    }
}

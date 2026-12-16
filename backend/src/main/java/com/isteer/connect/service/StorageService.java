package com.isteer.connect.service;

import java.io.InputStream;

/** Where uploaded files live. Swap implementations with STORAGE_TYPE (local | s3) without code changes. */
public interface StorageService {
    /** Stores the file and returns the URL clients should use (absolute for S3/CDN, /files/... for local). */
    String store(String key, InputStream data, long size, String contentType) throws Exception;
    void delete(String url);
}

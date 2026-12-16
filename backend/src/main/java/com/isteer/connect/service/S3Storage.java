package com.isteer.connect.service;

import com.isteer.connect.config.AppProperties;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.core.checksums.RequestChecksumCalculation;
import software.amazon.awssdk.core.checksums.ResponseChecksumValidation;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

import java.io.InputStream;
import java.net.URI;

/** Works with AWS S3, Cloudflare R2, MinIO, DigitalOcean Spaces, Wasabi and other S3-compatible stores. */
@Service
@ConditionalOnProperty(name = "app.storage.type", havingValue = "s3")
public class S3Storage implements StorageService {
    private final S3Client s3;
    private final String bucket;
    private final String base;

    public S3Storage(AppProperties props) {
        var c = props.storage().s3();
        var b = S3Client.builder()
                .region(Region.of(c.region() == null || c.region().isBlank() ? "auto" : c.region()))
                .serviceConfiguration(S3Configuration.builder().pathStyleAccessEnabled(c.pathStyle()).build())
                // Third-party S3 stores (R2, Supabase, MinIO) don't all accept the SDK's default streaming checksums.
                .requestChecksumCalculation(RequestChecksumCalculation.WHEN_REQUIRED)
                .responseChecksumValidation(ResponseChecksumValidation.WHEN_REQUIRED);
        if (c.endpoint() != null && !c.endpoint().isBlank()) b.endpointOverride(URI.create(c.endpoint()));
        b.credentialsProvider(c.accessKey() != null && !c.accessKey().isBlank()
                ? StaticCredentialsProvider.create(AwsBasicCredentials.create(c.accessKey(), c.secretKey()))
                : DefaultCredentialsProvider.builder().build());
        this.s3 = b.build();
        this.bucket = c.bucket();
        String pb = props.storage().publicBaseUrl();
        if (pb == null || pb.isBlank()) throw new IllegalStateException("STORAGE_PUBLIC_BASE_URL is required when STORAGE_TYPE=s3");
        this.base = pb.replaceAll("/$", "");
    }

    @Override
    public String store(String key, InputStream data, long size, String contentType) {
        s3.putObject(PutObjectRequest.builder().bucket(bucket).key(key).contentType(contentType)
                        .cacheControl("public, max-age=31536000, immutable").build(),
                RequestBody.fromInputStream(data, size));
        return base + "/" + key;
    }

    @Override
    public void delete(String url) {
        if (url == null || !url.startsWith(base + "/")) return;
        try { s3.deleteObject(DeleteObjectRequest.builder().bucket(bucket).key(url.substring(base.length() + 1)).build()); }
        catch (Exception ignored) { }
    }
}

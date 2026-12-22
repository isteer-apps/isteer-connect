package com.isteer.connect.service;

import com.isteer.connect.common.ApiException;
import com.isteer.connect.config.AppProperties;
import com.isteer.connect.domain.Enums.MediaType;
import com.isteer.connect.web.dto.Dto;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class MediaService {
    private static final Set<String> DOC_EXT = Set.of("pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv", "zip", "rtf", "odt", "ods", "odp", "md");
    private static final Map<String, String> IMG_EXT = Map.of("image/jpeg", "jpg", "image/png", "png", "image/webp", "webp",
            "image/gif", "gif", "image/heic", "heic", "image/heif", "heif", "image/avif", "avif");
    private final StorageService storage;
    private final AppProperties props;

    public Dto.UploadRes upload(MultipartFile file, String purpose, Long userId) {
        if (file == null || file.isEmpty()) throw ApiException.badRequest("Choose a file to upload.");
        String ct = file.getContentType() == null ? "application/octet-stream" : file.getContentType().toLowerCase(Locale.ROOT);
        String original = file.getOriginalFilename() == null ? "file" : file.getOriginalFilename();
        String ext = original.contains(".") ? original.substring(original.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT) : "";
        var m = props.media();
        MediaType type;
        if (ct.startsWith("image/")) {
            if (!IMG_EXT.containsKey(ct)) throw ApiException.badRequest("That image format isn't supported. Use JPG, PNG, WEBP or GIF.");
            type = MediaType.IMAGE; ext = IMG_EXT.get(ct);
            limit(file, m.maxImageMb(), "Images");
        } else if (ct.startsWith("video/")) {
            type = MediaType.VIDEO;
            if (ext.isEmpty() || ext.length() > 5) ext = ct.contains("quicktime") ? "mov" : "mp4";
            limit(file, m.maxVideoMb(), "Videos");
        } else if (DOC_EXT.contains(ext)) {
            if ("avatar".equals(purpose) || "story".equals(purpose)) throw ApiException.badRequest("Please choose a photo or video.");
            type = MediaType.FILE;
            limit(file, m.maxFileMb(), "Files");
        } else {
            throw ApiException.badRequest("That file type isn't supported.");
        }
        if ("avatar".equals(purpose) && type != MediaType.IMAGE) throw ApiException.badRequest("Profile pictures must be images.");

        LocalDate d = LocalDate.now();
        String key = "%s/%d/%02d/%s.%s".formatted(safe(purpose), d.getYear(), d.getMonthValue(), UUID.randomUUID(), ext);
        try (var in = file.getInputStream()) {
            String url = storage.store(key, in, file.getSize(), ct);
            String name = original.length() > 200 ? original.substring(0, 200) : original;
            return new Dto.UploadRes(url, type, name, file.getSize());
        } catch (ApiException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException("Upload failed", e);
        }
    }

    private static void limit(MultipartFile f, int mb, String what) {
        if (f.getSize() > (long) mb * 1024 * 1024) throw ApiException.badRequest(what + " can be up to " + mb + " MB.");
    }

    private static String safe(String purpose) {
        return switch (purpose == null ? "" : purpose) {
            case "avatar", "story", "chat", "community", "post" -> purpose;
            default -> "post";
        };
    }
}

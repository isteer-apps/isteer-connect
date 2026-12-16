package com.isteer.connect.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Embeddable
@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class MediaItem {
    @Column(nullable = false, length = 500)
    private String url;
    @Enumerated(EnumType.STRING)
    @Column(name = "media_type", nullable = false, length = 10)
    private Enums.MediaType mediaType;
    @Column(name = "file_name", length = 200)
    private String fileName;
    @Column(name = "size_bytes")
    private Long size;
}

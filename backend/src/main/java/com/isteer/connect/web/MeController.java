package com.isteer.connect.web;

import com.isteer.connect.security.Me;
import com.isteer.connect.service.*;
import com.isteer.connect.web.dto.Dto;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api")
public class MeController {
    private final UserService users;
    private final AuthService auth;
    private final StoryService stories;
    private final MediaService media;

    @GetMapping("/me")
    public Dto.MeDto me() { return users.me(Me.id()); }

    @PatchMapping("/me")
    public Dto.MeDto update(@Valid @RequestBody Dto.UpdateMeReq r) { return users.update(Me.id(), r); }

    @PutMapping("/me/avatar")
    public Dto.MeDto avatar(@Valid @RequestBody Dto.AvatarReq r) { return users.avatar(Me.id(), r.url()); }

    @PostMapping("/me/password")
    public ResponseEntity<Void> password(@Valid @RequestBody Dto.PasswordReq r) {
        auth.changePassword(Me.id(), r);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/users")
    public List<Dto.UserSummary> search(@RequestParam(defaultValue = "") String q, @RequestParam(defaultValue = "30") int limit) {
        return users.search(q, limit);
    }

    @GetMapping("/users/admins")
    public List<Dto.UserSummary> admins() { return users.admins(); }

    @GetMapping("/users/{username}")
    public Dto.Profile profile(@PathVariable String username) { return users.profile(username); }

    @GetMapping("/users/{username}/stories")
    public Dto.StoryGroup userStories(@PathVariable String username) { return stories.ofUser(username, Me.id()); }

    @GetMapping("/users/{username}/achievements")
    public List<Dto.StoryDto> achievements(@PathVariable String username) { return stories.achievements(username, Me.id()); }

    @PostMapping(value = "/media", consumes = "multipart/form-data")
    public Dto.UploadRes upload(@RequestParam("file") MultipartFile file, @RequestParam(defaultValue = "post") String purpose) {
        return media.upload(file, purpose, Me.id());
    }
}

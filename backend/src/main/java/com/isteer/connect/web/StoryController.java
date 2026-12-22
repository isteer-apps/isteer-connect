package com.isteer.connect.web;

import com.isteer.connect.security.AuthUser;
import com.isteer.connect.security.Me;
import com.isteer.connect.service.DmService;
import com.isteer.connect.service.StoryService;
import com.isteer.connect.web.dto.Dto;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/stories")
public class StoryController {
    private final StoryService stories;
    private final DmService dms;

    @GetMapping
    public Dto.StoriesRes all() { return stories.all(Me.id()); }

    @PostMapping
    public Dto.StoryDto create(@Valid @RequestBody Dto.CreateStoryReq r) { return stories.create(Me.id(), r); }

    @PostMapping("/{id}/view")
    public ResponseEntity<Void> view(@PathVariable Long id) { stories.view(id, Me.id()); return ResponseEntity.noContent().build(); }

    @GetMapping("/{id}/viewers")
    public List<Dto.Viewer> viewers(@PathVariable Long id) { return stories.viewers(id, Me.id()); }

    @PostMapping("/{id}/reply")
    public Dto.DmDto reply(@PathVariable Long id, @Valid @RequestBody Dto.BodyReq r) { return dms.replyToStory(id, Me.id(), r.body()); }

    @PostMapping("/{id}/like")
    public Map<String, Boolean> like(@PathVariable Long id) {
        if (stories.like(id, Me.id(), true)) {
            try { dms.replyToStory(id, Me.id(), "\u2764\ufe0f Liked your story"); } catch (Exception ignored) { /* the like still counts */ }
        }
        return Map.of("liked", true);
    }

    @DeleteMapping("/{id}/like")
    public Map<String, Boolean> unlike(@PathVariable Long id) { stories.like(id, Me.id(), false); return Map.of("liked", false); }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) { AuthUser u = Me.get(); stories.delete(id, u.id(), u.admin()); return ResponseEntity.noContent().build(); }
}

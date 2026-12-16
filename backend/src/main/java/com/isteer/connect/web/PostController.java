package com.isteer.connect.web;

import com.isteer.connect.security.AuthUser;
import com.isteer.connect.security.Me;
import com.isteer.connect.service.*;
import com.isteer.connect.web.dto.Dto;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api")
public class PostController {
    private final PostService posts;
    private final MessageService messages;
    private final HomeService home;

    @GetMapping("/feed")
    public List<Dto.PostDto> feed(@RequestParam(required = false) Long before) { return posts.feed(Me.id(), before); }

    @GetMapping("/home/highlights")
    public Dto.Highlights highlights() { return home.highlights(Me.id()); }

    @PostMapping("/posts/{id}/reactions")
    public Dto.PostDto react(@PathVariable Long id, @Valid @RequestBody Dto.ReactReq r) { AuthUser u = Me.get(); return posts.react(id, u.id(), u.admin(), r.type()); }

    @PostMapping("/posts/{id}/rsvp")
    public Dto.PostDto rsvp(@PathVariable Long id, @RequestBody Dto.RsvpReq r) { AuthUser u = Me.get(); return posts.rsvp(id, u.id(), u.admin(), r.going()); }

    @PostMapping("/posts/{id}/pin")
    public Dto.PostDto pin(@PathVariable Long id, @RequestBody Dto.PinReq r) { AuthUser u = Me.get(); return posts.pin(id, u.id(), u.admin(), r.pinned()); }

    @DeleteMapping("/posts/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) { AuthUser u = Me.get(); posts.delete(id, u.id(), u.admin()); return ResponseEntity.noContent().build(); }

    @PostMapping("/posts/{id}/report")
    public ResponseEntity<Void> report(@PathVariable Long id, @Valid @RequestBody Dto.ReportReq r) { AuthUser u = Me.get(); posts.report(id, u.id(), u.admin(), r.reason()); return ResponseEntity.noContent().build(); }

    @GetMapping("/posts/{id}/thread")
    public Dto.ThreadDto thread(@PathVariable Long id) { AuthUser u = Me.get(); return messages.thread(id, u.id(), u.admin()); }

    @PostMapping("/posts/{id}/thread")
    public Dto.MessageDto reply(@PathVariable Long id, @Valid @RequestBody Dto.SendReq r) { AuthUser u = Me.get(); return messages.reply(id, u.id(), u.admin(), r); }
}

package com.isteer.connect.web.dto;

import com.isteer.connect.domain.Enums;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** All request/response shapes used by the REST API, in one place. */
public final class Dto {
    private Dto() {}

    // ---------- shared ----------
    public record Stone(Enums.StoneTier tier, int years) {}
    public record UserSummary(Long id, String username, String fullName, String designation, String team, String avatarUrl,
                              Stone stone, boolean founder, boolean hasActiveStory) {}
    public record Media(@NotBlank @Size(max = 500) String url, @NotNull Enums.MediaType mediaType,
                        @Size(max = 200) String fileName, Long size) {}
    public record CommunityRef(Long id, String slug, String name, String color, String iconUrl) {}

    // ---------- auth ----------
    public record EmailReq(@NotBlank @Email @Size(max = 254) String email) {}
    public record VerifyReq(@NotBlank @Email String email, @NotBlank @Pattern(regexp = "\\d{6}", message = "must be 6 digits") String code) {}
    public record VerifyRes(String signupToken, String suggestedUsername, String suggestedName) {}
    public record CompleteSignupReq(@NotBlank String signupToken,
                                    @NotBlank @Size(min = 3, max = 30) @Pattern(regexp = "[a-zA-Z0-9._]+", message = "can only use letters, numbers, dots and underscores") String username,
                                    @NotBlank @Size(max = 80) String fullName,
                                    @Size(max = 80) String designation,
                                    @NotBlank @Size(min = 8, max = 100) String password) {}
    public record LoginReq(@NotBlank String login, @NotBlank String password) {}
    public record RefreshReq(@NotBlank String refreshToken) {}
    public record ResetReq(@NotBlank @Email String email, @NotBlank String code, @NotBlank @Size(min = 8, max = 100) String newPassword) {}
    public record AuthRes(String accessToken, String refreshToken, MeDto user) {}
    public record PublicConfig(String appName, String allowedDomain, String vapidPublicKey, int maxVideoMb) {}

    // ---------- me / users ----------
    public record MeDto(Long id, String email, String username, String fullName, String designation, String team, String bio,
                        String avatarUrl, LocalDate birthday, LocalDate joinedOn, boolean founder, Stone stone,
                        Enums.Role role, Enums.UserStatus status, boolean hasActiveStory) {}
    public record UpdateMeReq(@NotBlank @Size(max = 80) String fullName, @Size(max = 80) String designation, @Size(max = 80) String team,
                              @Size(max = 300) String bio, LocalDate birthday) {}
    public record AvatarReq(@NotBlank @Size(max = 500) String url) {}
    public record PasswordReq(@NotBlank String currentPassword, @NotBlank @Size(min = 8, max = 100) String newPassword) {}
    public record Counts(long communities, long achievements, long posts) {}
    public record Profile(Long id, String username, String fullName, String designation, String team, String bio, String avatarUrl,
                          LocalDate joinedOn, boolean founder, Stone stone, boolean hasActiveStory, Counts counts,
                          List<CommunityRef> communities) {}

    // ---------- media ----------
    public record UploadRes(String url, Enums.MediaType mediaType, String fileName, long size) {}

    // ---------- communities ----------
    public record CommunitySummary(Long id, String slug, String name, String description, String color, String iconUrl,
                                   Enums.CommunityType type, Enums.CommunityStatus status, long memberCount,
                                   Enums.MemberStatus myStatus, Enums.MemberRole myRole, long newPosts, boolean hidden) {}
    public record CommunityDetail(Long id, String slug, String name, String description, String color, String iconUrl,
                                  Enums.CommunityType type, Enums.CommunityStatus status, long memberCount,
                                  Enums.MemberStatus myStatus, Enums.MemberRole myRole, boolean muted, long unreadMessages,
                                  List<UserSummary> membersPreview, List<StoryGroup> stories, boolean hidden, boolean canManage,
                                  List<NewMember> newMembers) {}
    /** Someone who joined a community recently (shown as "New joiners"). */
    public record NewMember(UserSummary user, Instant joinedAt) {}
    public record RoleReq(@NotNull Enums.MemberRole role) {}
    public record HiddenReq(boolean hidden) {}
    public record CreateCommunityReq(@NotBlank @Size(min = 3, max = 60) String name, @Size(max = 300) String description,
                                     @Pattern(regexp = "#[0-9A-Fa-f]{6}") String color, @Size(max = 500) String iconUrl,
                                     List<Long> memberIds) {}
    public record MemberDto(UserSummary user, Enums.MemberRole role, Instant joinedAt) {}
    public record UserIdsReq(@NotEmpty List<Long> userIds) {}
    public record MuteReq(boolean muted) {}

    // ---------- posts ----------
    public record EventInfo(Instant at, String place, long going, long notGoing, Boolean myRsvp) {}
    public record PostDto(Long id, Long communityId, String communitySlug, String communityName, String communityColor,
                          Enums.CommunityType communityType, Enums.PostKind kind, String title, String body, List<Media> media,
                          UserSummary author, Instant createdAt, Instant publishedAt, Instant publishAt, boolean scheduled,
                          boolean pinned, Map<String, Long> reactions, Enums.ReactionType myReaction, long replyCount, EventInfo event) {}
    public record CreatePostReq(Enums.PostKind kind, @Size(max = 120) String title, @Size(max = 5000) String body,
                                @Valid @Size(max = 10) List<Media> media, Instant eventAt, @Size(max = 120) String eventPlace,
                                Instant publishAt) {}
    public record ReactReq(@NotNull Enums.ReactionType type) {}
    public record RsvpReq(boolean going) {}
    public record PinReq(boolean pinned) {}
    public record ReportReq(@NotBlank @Size(min = 3, max = 500) String reason) {}

    // ---------- messages ----------
    public record MessageDto(Long id, Long communityId, Long threadPostId, UserSummary author, String body, List<Media> media, Instant createdAt) {}
    public record SendReq(@Size(max = 4000) String body, @Valid @Size(max = 10) List<Media> media) {}
    public record ThreadSummary(PostDto post, long replyCount, Instant lastReplyAt, List<MessageDto> lastReplies) {}
    public record ThreadDto(PostDto post, List<MessageDto> replies) {}

    // ---------- stories ----------
    public record StoryDto(Long id, UserSummary author, CommunityRef community, String mediaUrl, Enums.MediaType mediaType,
                           String text, String bgColor, Instant createdAt, Instant expiresAt, boolean seen, Long viewCount, boolean liked) {}
    public record StoryGroup(String key, String kind, UserSummary user, CommunityRef community, List<StoryDto> stories, boolean allSeen) {}
    public record StoriesRes(List<StoryGroup> groups) {}
    public record CreateStoryReq(@Size(max = 500) String mediaUrl, @NotNull Enums.MediaType mediaType, @Size(max = 300) String text,
                                 @Pattern(regexp = "#[0-9A-Fa-f]{6}") String bgColor, Long communityId) {}
    public record Viewer(UserSummary user, Instant viewedAt, boolean liked) {}
    public record BodyReq(@NotBlank @Size(max = 2000) String body) {}

    // ---------- direct messages ----------
    public record DmDto(Long id, UserSummary author, String body, List<Media> media, Long storyId, Instant createdAt,
                        Instant deliveredAt, Instant readAt, List<Long> likedBy) {}
    /** One row of the Communities tab in the inbox. */
    public record CommunityChat(CommunityRef community, MessageDto lastMessage, long unread, boolean muted) {}
    public record Conversation(UserSummary user, DmDto lastMessage, long unread) {}
    public record ConversationDetail(UserSummary user, List<DmDto> messages) {}

    // ---------- notifications ----------
    public record NotificationDto(Long id, String type, String title, String body, String link, UserSummary actor, boolean read, Instant createdAt) {}
    public record Unread(long notifications, long dms, long chats) {}
    public record PushSubReq(@NotBlank @Size(max = 1000) String endpoint, @NotBlank String p256dh, @NotBlank String auth, @Size(max = 300) String userAgent,
                             @Pattern(regexp = "CONNECT|PULSE|PULSE_ADMIN") String app) {}
    public record PushUnsubReq(@NotBlank String endpoint) {}

    // ---------- home ----------
    public record Celebration(UserSummary user, String kind, int years) {}
    public record Highlights(PostDto latestAnnouncement, List<CommunitySummary> myCommunities, List<Celebration> celebrations,
                             List<PostDto> events, List<CommunitySummary> suggested) {}

    // ---------- admin ----------
    public record AdminOverview(long activeUsers, long pendingCommunities, long pendingMembers, long activeCommunities,
                                long openReports, long postsThisWeek, long scheduledPosts) {}
    public record PendingCommunity(Long id, String slug, String name, String description, String color, String iconUrl,
                                   UserSummary createdBy, long requestedMembers, Instant createdAt) {}
    public record JoinRequest(UserSummary user, CommunityRef community, UserSummary addedBy, Instant requestedAt) {}
    public record AdminUser(Long id, String email, String username, String fullName, String designation, String team, String avatarUrl,
                            LocalDate joinedOn, boolean founder, Stone stone, Enums.Role role, Enums.UserStatus status, Instant createdAt) {}
    public record AdminUserUpdate(LocalDate joinedOn, Boolean founder, Enums.Role role, Enums.UserStatus status,
                                  @Size(max = 80) String designation, @Size(max = 80) String team) {}
    public record ReportDto(Long id, String reason, UserSummary reporter, PostDto post, Instant createdAt) {}
    public record ResolveReq(@NotBlank @Pattern(regexp = "DISMISS|DELETE") String action) {}
}

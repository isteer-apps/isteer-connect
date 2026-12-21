package com.isteer.connect.domain;

public final class Enums {
    private Enums() {}
    public enum Role { USER, ADMIN }
    public enum UserStatus { ACTIVE, ALUMNI, DEACTIVATED }
    public enum OtpPurpose { SIGNUP, RESET, LOGIN }
    public enum CommunityType { NORMAL, GLOBAL, ALUMNI }
    public enum CommunityStatus { PENDING, ACTIVE, REJECTED }
    public enum MemberRole { OWNER, MODERATOR, MEMBER }
    public enum MemberStatus { PENDING, APPROVED }
    public enum PostKind { TEXT, NOTICE, POSTER, CIRCULAR, EVENT, ANNOUNCEMENT, CELEBRATION }
    public enum MediaType { IMAGE, VIDEO, FILE, TEXT }
    public enum ReactionType { LIKE, LOVE, CELEBRATE, CLAP, LAUGH }
    public enum ReportStatus { OPEN, RESOLVED }
    public enum StoneTier { BRONZE, SILVER, GOLD }
}

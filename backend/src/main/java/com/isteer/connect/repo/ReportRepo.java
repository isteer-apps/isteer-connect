package com.isteer.connect.repo;

import com.isteer.connect.domain.Enums;
import com.isteer.connect.domain.Report;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface ReportRepo extends JpaRepository<Report, Long> {
    @Query("select r from Report r join fetch r.post p join fetch p.community join fetch r.reporter where r.status = com.isteer.connect.domain.Enums.ReportStatus.OPEN order by r.createdAt")
    List<Report> open();
    long countByStatus(Enums.ReportStatus status);
}

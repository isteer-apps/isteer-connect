package com.isteer.connect.service;

import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.Map;

/** Pushes live events to open apps over WebSocket (after the DB transaction commits). */
@Service
@RequiredArgsConstructor
public class Realtime {
    private final SimpMessagingTemplate ws;

    public void toCommunity(Long communityId, Map<String, Object> event) {
        afterCommit(() -> ws.convertAndSend("/topic/community." + communityId, event));
    }

    public void toUser(Long userId, Map<String, Object> event) {
        afterCommit(() -> ws.convertAndSendToUser(String.valueOf(userId), "/queue/events", event));
    }

    static void afterCommit(Runnable r) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCommit() { r.run(); }
            });
        } else {
            r.run();
        }
    }
}

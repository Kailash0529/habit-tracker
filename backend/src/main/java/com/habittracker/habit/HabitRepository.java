package com.habittracker.habit;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface HabitRepository extends JpaRepository<Habit, Long> {

    List<Habit> findAllByDeletedAtIsNull();

    List<Habit> findAllByUserIdOrderByCreatedAtDesc(Long userId);

    List<Habit> findAllByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(Long userId);

    List<Habit> findAllByUserIdAndArchivedAndDeletedAtIsNullOrderByCreatedAtDesc(Long userId, boolean archived);

    List<Habit> findAllByUserIdAndDeletedAtIsNotNullOrderByDeletedAtDesc(Long userId);

    Optional<Habit> findByIdAndUserIdAndDeletedAtIsNull(Long id, Long userId);

    Optional<Habit> findByIdAndUserIdAndDeletedAtIsNotNull(Long id, Long userId);
}

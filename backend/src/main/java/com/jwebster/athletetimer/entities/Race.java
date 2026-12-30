package com.jwebster.athletetimer.entities;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonManagedReference;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Getter
@Setter
@NoArgsConstructor
public class Race {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "owner_id")
    @JsonIgnore
    private String ownerId;

    private String raceName = "Untitled Result";
    private LocalDateTime startTime;

    @OneToMany(mappedBy = "race", cascade = CascadeType.ALL, orphanRemoval = true)
    @JsonManagedReference
    private List<Performance> performances = new ArrayList<>();


    public Race(String raceName, LocalDateTime startTime) {
        this.raceName = raceName;
        this.startTime = startTime;
    }

    @Override
    public String toString() {
        return "Race{" +
                "id=" + id +
                ", raceName='" + raceName + '\'' +
                ", startTime=" + startTime +
                '}';
    }
}

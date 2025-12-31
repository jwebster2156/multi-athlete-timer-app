package com.jwebster.athletetimer.entities;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

@Entity
@Getter
@Setter
@NoArgsConstructor
public class Performance {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "athlete_id")
    private Athlete athlete;

    @ManyToOne
    @JoinColumn(name = "race_id")
    @JsonBackReference
    private Race race;

    private Long totalTimeMillis;

    @ElementCollection
    private List<Long> laps = new ArrayList<>();

    public Performance(Athlete athlete, Race race, Long totalTimeMillis, List<Long> laps) {
        this.athlete = athlete;
        this.race = race;
        this.totalTimeMillis = totalTimeMillis;
        this.laps = (laps != null) ? laps : new ArrayList<>();
    }

    @Override
    public String toString() {
        return "Performance{" +
                "id=" + id +
                ", totalTimeMillis=" + totalTimeMillis +
                ", laps=" + laps +
                '}';
    }
}

package com.jwebster.athletetimer.entities;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(uniqueConstraints = @UniqueConstraint(columnNames = {"owner_id", "name"}))
@Getter
@Setter
@NoArgsConstructor
public class Team {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "owner_id")
    @JsonIgnore
    private String ownerId;

    @NotBlank(message = "Team name cannot be blank")
    @Size(min = 1, max = 50, message = "Team name must be between 1 and 50 characters long")
    @Column(nullable = false)
    private String name;

    @Pattern(regexp = "^#[0-9A-Fa-f]{6}$", message = "Color must be a valid hex code (e.g. #0d6efd)")
    private String color = "#0d6efd";

    @OneToMany(mappedBy = "team")
    @JsonIgnore
    private List<Athlete> athletes = new ArrayList<>();

    public Team(String name) {
        this.name = name;
    }

    public Team(String name, String color) {
        this.name = name;
        this.color = color;
    }

    @Override
    public String toString() {
        return "Team{" +
                "id=" + id +
                ", name='" + name + '\'' +
                ", color='" + color + '\'' +
                '}';
    }
}

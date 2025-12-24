package com.jwebster.athletetimer.entities;

import jakarta.persistence.*;
import lombok.Data;

@Entity
@Data
public class Athlete {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String firstName;
    private String lastName;
    @Enumerated(EnumType.STRING)
    private Gender gender;
}

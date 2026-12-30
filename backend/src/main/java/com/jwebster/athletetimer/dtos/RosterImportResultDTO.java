package com.jwebster.athletetimer.dtos;

import com.jwebster.athletetimer.entities.Athlete;
import com.jwebster.athletetimer.entities.Team;
import lombok.Getter;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
public class RosterImportResultDTO {
    private int importedCount;
    private int skippedCount;
    private int createdTeamsCount;
    private List<Athlete> athletes;
    private List<Team> teams;
}

-- View all athletes, their races, and their total time in seconds
SELECT first_name, last_name, gender, race_name, ROUND((total_time_millis / 1000.0), 3) AS total_time_seconds FROM athlete
JOIN performance ON athlete.id = performance.athlete_id
JOIN race ON race.id = performance.race_id
ORDER BY total_time_seconds;
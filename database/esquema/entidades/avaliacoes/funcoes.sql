-- Avaliações dos pontos: funções

CREATE VIEW app.v_point_review_summary
WITH (security_barrier = true) AS
SELECT r.point_id,
       count(*)                                    AS reviews,
       round(avg(r.rating)::numeric, 1)            AS avg_rating,
       round(avg(r.felt_safe::int)::numeric, 2)    AS pct_felt_safe,
       round(avg(r.felt_welcomed::int)::numeric, 2) AS pct_felt_welcomed
FROM app.point_reviews r
WHERE r.moderation_status = 'aprovada'
  AND app.is_staff_of_point(r.point_id)
GROUP BY r.point_id
HAVING count(*) >= 5;

COMMENT ON VIEW app.v_point_review_summary IS
  'O ponto vê só agregados, e só com 5+ avaliações aprovadas. Nunca quem avaliou nem quando.';

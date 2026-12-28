-- psql -v as_of="2026-12-28T04:00:00Z" -f docs/produto/consultas-metricas.sql
-- Apenas grupos elegíveis; sem totais ou identidades. Execute em banco autorizado.
WITH RECURSIVE caminhos AS (
  SELECT id AS original, id AS atual, ARRAY[id] AS percurso FROM actors
  UNION ALL
  SELECT c.original, i.target_actor_id, c.percurso || i.target_actor_id
  FROM caminhos c JOIN visitor_imports i ON i.source_actor_id = c.atual
  WHERE NOT i.target_actor_id = ANY(c.percurso)
), canonicos AS (
  SELECT DISTINCT ON (original) original, atual AS pessoa
  FROM caminhos ORDER BY original, cardinality(percurso) DESC
), excluidos AS (
  SELECT DISTINCT c.pessoa FROM metrics_actor_exclusions x
  JOIN canonicos c ON c.original = x.actor_id
  UNION
  SELECT DISTINCT c.pessoa FROM actors a
  JOIN users u ON u.id = a.user_id
  JOIN canonicos c ON c.original = a.id
  WHERE u.role IN ('EDITOR', 'ADMIN')
     OR EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = u.id AND ur.role IN ('EDITOR', 'ADMIN'))
), primeiras AS (
  SELECT c.pessoa, a.exercise_content_id, a.created_at,
         COALESCE(ev.topic_id, content.topic_id) AS topic_id,
         ROW_NUMBER() OVER (PARTITION BY c.pessoa, a.exercise_content_id ORDER BY a.created_at, a.id) AS ordem
  FROM attempts a
  JOIN canonicos c ON c.original = a.actor_id
  JOIN contents content ON content.id = a.exercise_content_id
  LEFT JOIN LATERAL (
    SELECT e.topic_id FROM learning_events e
    WHERE e.attempt_id = a.id AND e.event_type = 'attempt_submitted'
    LIMIT 1
  ) ev ON TRUE
  WHERE a.created_at < :'as_of'::timestamptz
    AND NOT EXISTS (SELECT 1 FROM excluidos x WHERE x.pessoa = c.pessoa)
)
SELECT t.name AS tema, COUNT(DISTINCT p.pessoa) AS pessoas
FROM primeiras p JOIN topics t ON t.id = p.topic_id
WHERE p.ordem = 1 AND p.created_at >= :'as_of'::timestamptz - interval '30 days'
GROUP BY t.id, t.name HAVING COUNT(DISTINCT p.pessoa) >= 10
ORDER BY pessoas DESC, t.id;

ALTER TABLE neighborhoods ADD COLUMN IF NOT EXISTS latitude DECIMAL(9,6);
ALTER TABLE neighborhoods ADD COLUMN IF NOT EXISTS longitude DECIMAL(9,6);

UPDATE neighborhoods SET latitude = 37.5563, longitude = 126.9236 WHERE name = 'Hongdae';
UPDATE neighborhoods SET latitude = 37.5559, longitude = 126.9368 WHERE name = 'Sinchon';
UPDATE neighborhoods SET latitude = 37.4979, longitude = 127.0276 WHERE name = 'Gangnam';
UPDATE neighborhoods SET latitude = 37.5347, longitude = 126.9946 WHERE name = 'Itaewon';
UPDATE neighborhoods SET latitude = 37.5446, longitude = 127.0559 WHERE name = 'Seongsu';
UPDATE neighborhoods SET latitude = 37.5133, longitude = 127.1000 WHERE name = 'Jamsil';

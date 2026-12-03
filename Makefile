DOCKER_COMPOSE = docker compose
DOCKER_TARGET = Docker-compose.yml

export COMPOSE_BAKE=true

.PHONY: all
all: build start

.PHONY: build
build:
	mkdir -p data/images
	mkdir -p data/database
	mkdir -p data/profile_pictures
	cp app/default_pfps/* data/profile_pictures
	chmod 777 data/database
	chmod 777 data/profile_pictures
	chmod 777 data/images
	$(DOCKER_COMPOSE) -f $(DOCKER_TARGET) build

.PHONY: remote
remote:
	@echo "Connecting to mail.gaeym.com..."
	ssh -p 62829 \
		-N \
		-o ServerAliveInterval=60 \
		-o ServerAliveCountMax=3 \
		-L 172.17.0.1:2525:127.0.0.1:25 \
		debian@mail.gaeym.com

.PHONY: start
start:
	$(DOCKER_COMPOSE) -f $(DOCKER_TARGET) up -d

.PHONY: restart
restart:
	$(DOCKER_COMPOSE) -f $(DOCKER_TARGET) restart

.PHONY: stop
stop:
	$(DOCKER_COMPOSE) -f $(DOCKER_TARGET) down

.PHONY: rm
rm: stop
	$(DOCKER_COMPOSE) -f $(DOCKER_TARGET) rm

.PHONY: prune
prune:
	$(DOCKER_COMPOSE) -f $(DOCKER_TARGET) down -v
	docker system prune --all --force --volumes

DOCKER_TARGET = Docker-compose.yml

export COMPOSE_BAKE=true

.PHONY: all
all: build start

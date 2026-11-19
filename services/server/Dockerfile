FROM php:8.5.12-fpm

RUN echo "upload_max_filesize = 20M" > /usr/local/etc/php/conf.d/uploads.ini \
    && echo "post_max_size = 25M" >> /usr/local/etc/php/conf.d/uploads.ini \
    && echo "memory_limit = 256M" >> /usr/local/etc/php/conf.d/uploads.ini

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
       msmtp \
       msmtp-mta \
       ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY conf/msmtprc /etc/msmtprc
RUN chmod 644 /etc/msmtprc

WORKDIR /var/www/server
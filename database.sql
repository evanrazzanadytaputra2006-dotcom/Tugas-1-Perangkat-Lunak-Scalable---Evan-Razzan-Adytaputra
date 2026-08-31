CREATE DATABASE puisidb;

USE puisidb;

CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL,
    password VARCHAR(100) NOT NULL,
    nama VARCHAR(100) NOT NULL,
    no_id VARCHAR(20) NOT NULL
);

CREATE TABLE puisi (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    judul VARCHAR(100) NOT NULL,
    tgl_submit DATE NOT NULL,
    isi TEXT NOT NULL,
    kategori VARCHAR(50),
    keyword VARCHAR(100),

    FOREIGN KEY (user_id) REFERENCES users(id)
);
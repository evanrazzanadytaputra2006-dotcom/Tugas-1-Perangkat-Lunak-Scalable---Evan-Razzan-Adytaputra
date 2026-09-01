const http = require("http");
const fs = require("fs");
const crypto = require("crypto");
const mysql = require("mysql2/promise");
const { URL } = require("url");
require("dotenv").config();


// Connect to database
const db = mysql.createPool({
    host: "localhost",
    user: "root",
    password: process.env.DB_PASSWORD,
    database: "puisi"
});
const sessions = {};


//send response
function sendResponse(res, statusCode, data) {
    res.writeHead(statusCode, {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*"
    });
    res.end(JSON.stringify(data));
}


//get request
function getRequestBody(req) {
    return new Promise((resolve, reject) => {
        let body = "";

        req.on("data", chunk => {
            body += chunk;
        });

        req.on("end", () => {
            try {
                resolve(JSON.parse(body));
            } catch (error) {
                reject(error);
            }
        });
    });
}


//membuat session ID
function getSessionId(req) {
    const cookieHeader = req.headers.cookie;

    if (!cookieHeader) {
        return null;
    }

    const cookies = cookieHeader.split(";");

    for (const cookie of cookies) {
        const [name, value] = cookie.trim().split("=");
        if (name === "session_id") {
            return value;
        }
    }

    return null;
}


//get login user
function getLoggedInUser(req) {

    const sessionId = getSessionId(req);

    if (!sessionId) {
        return null;
    }

    return sessions[sessionId] || null;
}


//login
async function login(req, res) {
    try {
        const data = await getRequestBody(req);
        const username = data.username;
        const password = data.password;

        const [rows] = await db.execute(
            "SELECT * FROM users WHERE username = ? AND password = ?",
            [username, password]
        );

        if (rows.length === 0) {
            sendResponse(res, 401, {
                success: false,
                message: "Username atau password salah"
            });
            return;
        }

        const user = rows[0];

        //Buat random session ID
        const sessionId = crypto.randomBytes(32).toString("hex");

        //Store session
        sessions[sessionId] = user.id;

        res.writeHead(200, {
            "Content-Type": "application/json",
            "Set-Cookie": `session_id=${sessionId}; HttpOnly`
        });

        res.end(JSON.stringify({
            success: true,
            message: "Login berhasil",
            nama: user.nama
        }));

    } catch (error) {

        console.error(error);

        sendResponse(res, 500, {
            success: false,
            message: "Server error"
        });
    }
}


//regizter
async function register(req, res) {
    try {

        const data = await getRequestBody(req);
        const username = data.username;
        const nama = data.nama;
        const password = data.password;

        // Generate no_id
        const no_id = "USR-" + crypto.randomBytes(4).toString("hex");
        await db.execute(
            `INSERT INTO users
            (username, password, nama, no_id)
            VALUES (?, ?, ?, ?)`,
            [username, password, nama, no_id]
        );

        sendResponse(res, 200, {
            success: true,
            message: "Registrasi berhasil"
        });

    } catch (error) {
        console.error(error);
        sendResponse(res, 400, {
            success: false,
            message: "Registrasi gagal"
        });
    }
}


//submit puisi
async function submitPuisi(req, res) {
    try {
        // Check session
        const userId = getLoggedInUser(req);

        if (!userId) {
            sendResponse(res, 401, {
                success: false,
                message: "Anda harus login terlebih dahulu"
            });
            return;
        }

        const data = await getRequestBody(req);

        await db.execute(
            `INSERT INTO puisi
            (user_id, judul, tgl_submit, isi, kategori, keyword)
            VALUES (?, ?, ?, ?, ?, ?)`,
            [
                userId,
                data.judul,
                data.tgl_submit,
                data.isi,
                data.kategori,
                data.keyword
            ]
        );

        sendResponse(res, 200, {
            success: true,
            message: "Puisi berhasil disimpan"
        });

    } catch (error) {
        console.error(error);
        sendResponse(res, 500, {
            success: false,
            message: "Gagal menyimpan puisi"
        });
    }
}


//daftar puisi
async function daftarPuisi(req, res) {

    try {

        // Check session
        const userId = getLoggedInUser(req);
        if (!userId) {

            sendResponse(res, 401, {
                success: false,
                message: "Anda harus login terlebih dahulu"
            });
            return;
        }

        const [rows] = await db.execute(
            `SELECT
                tgl_submit,
                judul,
                kategori
             FROM puisi
             WHERE user_id = ?
             ORDER BY tgl_submit DESC`,
            [userId]
        );

        sendResponse(res, 200, {
            success: true,
            puisi: rows
        });

    } 
    
    catch (error) {
        console.error(error);
        sendResponse(res, 500, {
            success: false,
            message: "Gagal mengambil data puisi"
        });
    }
}


//http server
const server = http.createServer(async (req, res) => {
    const url = new URL(
        req.url,
        `http://${req.headers.host}`
    );
    const aksi = url.searchParams.get("aksi");


    // Serve index.html
    if (req.method === "GET" && !aksi) {
        fs.readFile("public/index.html", (error, data) => {

            if (error) {
                res.writeHead(500);
                res.end("Gagal membuka index.html");
                return;
            }

            res.writeHead(200, {
                "Content-Type": "text/html"
            });
            res.end(data);
        });

        return;
    }


    if (aksi === "login" && req.method === "POST") {
        await login(req, res);
        return;
    }


    if (aksi === "register" && req.method === "POST") {
        await register(req, res);
        return;
    }



    if (aksi === "submit_puisi" && req.method === "POST") {
        await submitPuisi(req, res);
        return;
    }


    //Daftar puisi
    if (aksi === "daftar_puisi" && req.method === "GET") {
        await daftarPuisi(req, res);
        return;
    }

    sendResponse(res, 404, {
        success: false,
        message: "Aksi tidak ditemukan"
    });
});


//start server
server.listen(3000, "0.0.0.0", () => {
    console.log("Server berjalan di http://localhost:3000");
});
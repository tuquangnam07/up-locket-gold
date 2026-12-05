var mode = typeof $response === "undefined" ? "Request" : "Response";
console.log("AI Filter Debug: " + mode);
$notification.post("AI Filter Debug", mode, "Script đã chạy");
$done({});

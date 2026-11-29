import { Chess } from "https://esm.sh/chess.js";
const game = new Chess();

const openingInput = document.querySelector(".opening-search-input");
const suggestions = document.querySelector(".suggestions");
const searchKey = document.querySelector(".opening-search-button");
const openingHeader = document.querySelector(".curr-opening-title");
const reportBoard = document.querySelector("chess-board");
const openingDescription = document.querySelector(".opening-description");
const titleMain = document.querySelector(".title-main");
const performanceBox = document.querySelector(".performance-box");
const frequencyBox = document.querySelector(".frequency-box");
const popularVariationBox = document.querySelector(".popular-variation-box");
const eloSelector = document.querySelector(".elo-selector");
const speedSelector = document.querySelector(".speed-selector");

const response = await fetch("data/openings.json");
const openings = await response.json();

// Init
const params = new URLSearchParams(window.location.search);
const webOpening = params.get("opening");
openingHeader.textContent = webOpening;
console.log(webOpening);

const currOpening = openings.find(function(o){
    return o.name === webOpening;
});
console.log(currOpening.uci);
initPosition(currOpening);

checkAndShowOpeningFullData();


// When clicked title, redir to the main page initial position.
titleMain.addEventListener("click", function() {
    window.location.href = "index.html";
})

// Find chess opening description --- with wikibook chess opening theory
console.log("this is the raw pgn: " + currOpening.pgn);
const description = await fetchDescription(fromPGNToTitle(currOpening.pgn));
description.forEach(function(p) {
    openingDescription.textContent = openingDescription.textContent + p;
});

// Searching
openingInput.addEventListener("input", function() {
    suggestions.replaceChildren();
    suggestions.classList.add("is-open");
    const actualInput = openingInput.value.trim();
    if (actualInput !== ""){
        let matchingOpening = openings.filter(opening => 
            opening.name.toLowerCase().startsWith(actualInput.toLowerCase())
        ).slice(0, 5);
        if (matchingOpening.length === 0){
            matchingOpening = openings.filter(opening => 
                opening.name.toLowerCase().includes(actualInput.toLowerCase())
            ).slice(0, 5);
        }
        matchingOpening.forEach(function(o) { 
            const suggestionOpenings = document.createElement("div");
            suggestionOpenings.textContent = o.name;
            suggestionOpenings.addEventListener("mousedown", function() {
                window.location.href = "report.html?opening=" + encodeURIComponent(o.name);
            })
            suggestions.append(suggestionOpenings);
        });
    }
});

openingInput.addEventListener("blur", function(){
    suggestions.classList.remove("is-open");
});

openingInput.addEventListener("keydown", function(event) {
    if (event.key === "Enter"){
        const actualInput = openingInput.value.trim();
        if (actualInput === "") return;
        const matchedOpening = suggestions.firstElementChild.textContent;
        if (matchedOpening !== "") {
            window.location.href = 
                "report.html?opening=" + encodeURIComponent(matchedOpening);
        }
    }
});

searchKey.addEventListener("mousedown", function() {
    const actualInput = openingInput.value.trim();
    if (actualInput === "") return;
    const matchedOpening = suggestions.firstElementChild.textContent;
    if (matchedOpening !== "") {
        window.location.href = 
            "report.html?opening=" + encodeURIComponent(matchedOpening);
    }
});

eloSelector.addEventListener("change", checkAndShowOpeningFullData);
speedSelector.addEventListener("change", checkAndShowOpeningFullData);

function initPosition(currOpening){
    const moves = currOpening.uci.split(" ");
    moves.forEach(function(currMove) {
        game.move({
            from: currMove.slice(0, 2),
            to: currMove.slice(2, 4),
            promotion: currMove[4]
        });
        console.log("moved: " + currMove + "---" + game.fen());
    });
    console.log(game.fen());
    reportBoard.setPosition(game.fen());
}

function fromPGNToTitle(pgn){
    let title = "Chess_Opening_Theory";
    let filteredArray = pgn.split(" ");
    console.log(filteredArray);
    filteredArray = filteredArray.filter(element => !element.includes("."));
    console.log(filteredArray);
    let toMove = true; // w to move.
    let index = 0;
    filteredArray.forEach(function(move){
        if(toMove){
            index++;
            title += "/" + index + "._" + move;
        }else{
            title += "/" + index + "..." + move;
        }
        toMove = !toMove;
    });
    console.log("this is new array: " + title);
    return title;
}

async function fetchDescription(title){
    let successGet = false;
    let data = null;
    let actualFirstParagraphLength = 0;
    let paragraphs = null;
    
    // If fails to get, return to the father opening and grab again.
    while(successGet === false){
        const response = await fetch(
            "/api/description?title=" + title
        );
        data = await response.json();

        if(data.parse !== undefined){
            console.log("this is data.parse.title: " + data.parse.title)
            console.log("this is data.parse: " + data.parse)
            paragraphs = fromHTMLtoParagraph(data);
            actualFirstParagraphLength = paragraphs[0]?.length ?? 0;
            if(actualFirstParagraphLength >= 20){
                successGet = true;
                console.log(data.parse.title + " length: " + actualFirstParagraphLength + " success!!!");
            }else{
                console.log("failed, this description is too short: length=" + actualFirstParagraphLength);
                title = backToFatherOpeningTitle(title);
            }
        }else{
            console.log("failed, this is the curr title:" + data.parse);
            title = backToFatherOpeningTitle(title);
        }
    }

    return paragraphs;
}

function fromHTMLtoParagraph(data){
    const parser = new DOMParser();
    const doc = parser.parseFromString(data.parse.text, "text/html");
    const paragraphs = doc.querySelectorAll("p");

    return Array.from(paragraphs, p => p.textContent.trim());
}

function backToFatherOpeningTitle(title){
    const index = title.lastIndexOf("/");
    title = title.slice(0,index);
    
    return title;
}

async function checkAndShowOpeningFullData(){
    let detailedData = null;
    let initialPositionData = null;
    const stringUCI = currOpening.uci.replaceAll(" ",",");
    
    console.log("try fetch: ")
    console.log("/api/opening?play=" + encodeURIComponent(stringUCI));

    let url = "";
    let databaseOption = "&db=0";
    if(eloSelector.value !== "master-game"){
        databaseOption = "&db=1";
        if(eloSelector.value !== "all"){
            url += "&ratings=" + eloSelector.value;
        }
        if(speedSelector.value !== "all"){
            url += "&speeds=" + speedSelector.value;
        }
    }
    url += databaseOption;

    const response = await fetch(
        "/api/opening?play=" + encodeURIComponent(stringUCI) + url
    );
    console.log("opening check request sent!");
    detailedData = await response.json();

    const initPositionResponse = await fetch(
        "/api/opening?play=" + url
    );
    console.log("initPos check request sent!");
    initialPositionData = await initPositionResponse.json();

    showPerformance(detailedData);
    showFrequency(detailedData, initialPositionData);
    showPopularVariations(detailedData);
}

function showPerformance(positionFullData){
    console.log(positionFullData);
    const totalGames = positionFullData.white + positionFullData.draws + positionFullData.black;
    const whiteWinRate = (positionFullData.white * 100 / totalGames).toFixed(1);
    const drawRate = (positionFullData.draws * 100 / totalGames).toFixed(1);
    const blackWinRate = (positionFullData.black * 100 / totalGames).toFixed(1);

    const newDiv = document.createElement("div");
    newDiv.textContent = "Total: " + totalGames + "---" + 
        whiteWinRate + "%/" + drawRate + "%/" + blackWinRate + "%";

    performanceBox.replaceChildren();
    performanceBox.appendChild(newDiv);
}

function showFrequency(positionFullData, initialPositionData){
    const totalGamesInitPos = initialPositionData.white + initialPositionData.draws + initialPositionData.black;
    const totalGamesCurrPos = positionFullData.white + positionFullData.draws + positionFullData.black;

    const newDiv = document.createElement("div");
    newDiv.textContent = (totalGamesCurrPos * 100 / totalGamesInitPos).toFixed(1) + 
        "%(" + toShorterNum(totalGamesCurrPos) + "/" + toShorterNum(totalGamesInitPos) + ")";

    frequencyBox.replaceChildren();
    frequencyBox.appendChild(newDiv);
}

function showPopularVariations(positionFullData){
    const totalGamesCurrPos = positionFullData.white + positionFullData.draws + positionFullData.black;
    const nextMoveFreq = positionFullData.moves.map(
        move => ((move.white + move.draws + move.black) * 100 / totalGamesCurrPos).toFixed(3)
    );
    const names = positionFullData.moves.map(move => move.opening?.name);
    const moves = positionFullData.moves.map(move => move.san);
    const size = names.length;
    let index = 1;
        
    popularVariationBox.replaceChildren();
    for(let i = 0; i < size; i++){
        if(names[i] !== undefined){
            const newDiv = document.createElement("div");
            newDiv.textContent = index + ". " + names[i] + 
                "--after: " + moves[i] + "--Freq: " + nextMoveFreq[i] + "%"; 
            popularVariationBox.appendChild(newDiv);
            index++;
        }
    }
    if(index === 1){
        const newDiv = document.createElement("div");
        newDiv.textContent = "No transposition next move!!!";
        popularVariationBox.appendChild(newDiv);
    }
}

function toShorterNum(num){
    if(num >= 1000000000){
        return (num / 1000000000).toFixed(2) + "B";
    }else if(num >= 1000000){
        return (num / 1000000).toFixed(2) + "M";
    }else if(num >= 1000){
        return (num / 1000).toFixed(2) + "K";
    }else{
        return num;
    }
}
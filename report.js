import { Chess } from "https://esm.sh/chess.js";
const game = new Chess();


const openingInput = document.querySelector(".opening-search-input");
const suggestions = document.querySelector(".suggestions");
const searchKey = document.querySelector(".opening-search-button");
const openingHeader = document.querySelector(".curr-opening-title");
const reportBoard = document.querySelector("chess-board");
const openingDescription = document.querySelector(".opening-description");
const titleMain = document.querySelector(".title-main");
const frequencyText = document.querySelector(".frequency-text");
const popularVariationBox = document.querySelector(".popular-variation-box");
const eloSelector = document.querySelector(".elo-selector");
const speedSelector = document.querySelector(".speed-selector");
const performanceBoxTotalGames = document.querySelector(".total-games");
const resultBarContainer = document.querySelector(".result-bar");


const response = await fetch("data/openings.json");
const openings = await response.json();


const formatter = new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2
});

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

    const resultBar = createResultBar(whiteWinRate, drawRate, blackWinRate);

    performanceBoxTotalGames.replaceChildren();
    performanceBoxTotalGames.textContent = totalGames;
    resultBarContainer.replaceChildren(resultBar);
}

function showFrequency(positionFullData, initialPositionData){
    const totalGamesInitPos = initialPositionData.white + initialPositionData.draws + initialPositionData.black;
    const totalGamesCurrPos = positionFullData.white + positionFullData.draws + positionFullData.black;
    const ratio = (totalGamesCurrPos * 100 / totalGamesInitPos).toFixed(1);

    const dashedArc = document.getElementById("dashed-arc");
    const diagramPercentage = document.getElementById("diagram-text");
    dashedArc.setAttribute("stroke-dasharray", (ratio + " 100"));
    diagramPercentage.textContent = ratio + "%";

    frequencyText.textContent = formatter.format(totalGamesCurrPos) + 
        "/" + formatter.format(totalGamesInitPos);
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
            const indexDiv = document.createElement("div");
            indexDiv.textContent = i + 1;
            const variationDiv = document.createElement("div");
            variationDiv.textContent = names[i];
            const moveDiv = document.createElement("div");
            moveDiv.textContent = moves[i];
            const freqFlex = createFrequencyFlex(nextMoveFreq[i]);

            popularVariationBox.append(indexDiv, variationDiv, moveDiv, freqFlex);
            index++;
        }
    }
    if(index === 1){
        const newDiv = document.createElement("div");
        newDiv.textContent = "No transposition next move!!!";
        popularVariationBox.appendChild(newDiv);
    }
}

function createResultBar(whiteRate, drawRate, blackRate){
    const resultBar = document.createElement("div");
    resultBar.classList.add("result-bar");
            
    const whiteWin = createResultBarSegment("white-win", whiteRate);
    const draw = createResultBarSegment("draw", drawRate);
    const blackWin = createResultBarSegment("black-win", blackRate);

    resultBar.append(whiteWin, draw, blackWin);

    whiteWin.style.flexGrow = whiteWin;
    draw.style.flexGrow = draw;
    blackWin.style.flexGrow = blackWin;

    return resultBar;
}

function createResultBarSegment(className, winrate){
    const newDiv = document.createElement("div");
    newDiv.classList.add(className);
    newDiv.classList.add("result-segment");
    newDiv.style.width = `${winrate}%`;
    newDiv.textContent = winrate + "%";

    return newDiv;
}

function createFrequencyFlex(freq){
    const flexDiv = document.createElement("div");
    flexDiv.classList.add("frequency-column");

    const freqText = document.createElement("div");
    freqText.textContent = freq + "%";

    const freqBar = createFrequencyBar(freq);

    flexDiv.appendChild(freqText);
    flexDiv.appendChild(freqBar);

    return flexDiv;
}

function createFrequencyBar(freq){
    const freqBar = document.createElement("div");
    freqBar.classList.add("frequency-bar");
            
    const frequencySegment = createFrequencyBarSegment("frequency-fill", freq);

    freqBar.append(frequencySegment);

    frequencySegment.style.flexGrow = frequencySegment;

    return freqBar;
}

function createFrequencyBarSegment(className, winrate){
    const newDiv = document.createElement("div");
    newDiv.classList.add(className);
    newDiv.classList.add("result-segment");
    newDiv.style.width = `${winrate}%`;

    return newDiv;
}
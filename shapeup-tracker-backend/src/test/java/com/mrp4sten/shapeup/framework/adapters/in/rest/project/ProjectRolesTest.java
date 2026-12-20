package com.mrp4sten.shapeup.framework.adapters.in.rest.project;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;

import io.agroal.api.AgroalDataSource;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.security.SecurityAttribute;
import io.quarkus.test.security.TestSecurity;
import io.restassured.http.ContentType;
import jakarta.inject.Inject;
import org.junit.jupiter.api.Test;

/** Members and roles through the real HTTP API and database. */
@QuarkusTest
class ProjectRolesTest {

    @Inject
    AgroalDataSource dataSource;

    @Test
    @TestSecurity(user = "alice", attributes = {
            @SecurityAttribute(key = "email", value = "Alice@Example.com"),
            @SecurityAttribute(key = "name", value = "Alice")})
    void meStoresTheSignedInUser() {
        given().when().get("/me").then().statusCode(200)
                .body("id", equalTo("alice"))
                .body("email", equalTo("alice@example.com"))
                .body("name", equalTo("Alice"));
    }

    @Test
    @TestSecurity(user = "owner-1")
    void theCreatorOwnsTheProjectAndManagesItsMembers() {
        new TestData(dataSource).user("bob-1");
        int project = given().contentType(ContentType.JSON).body("{\"name\":\"Team\"}")
                .when().post("/projects").then().statusCode(201)
                .body("role", equalTo("OWNER"))
                .extract().path("id");
        String members = "/projects/" + project + "/members";

        given().contentType(ContentType.JSON).body("{\"email\":\"BOB-1@example.com\",\"role\":\"VIEWER\"}")
                .when().post(members).then().statusCode(201)
                .body("user.id", equalTo("bob-1"))
                .body("role", equalTo("VIEWER"));
        given().contentType(ContentType.JSON).body("{\"email\":\"bob-1@example.com\",\"role\":\"EDITOR\"}")
                .when().post(members).then().statusCode(409);
        given().contentType(ContentType.JSON).body("{\"email\":\"ghost@example.com\",\"role\":\"EDITOR\"}")
                .when().post(members).then().statusCode(404);

        given().contentType(ContentType.JSON).body("{\"role\":\"EDITOR\"}")
                .when().put(members + "/bob-1").then().statusCode(200).body("role", equalTo("EDITOR"));
        given().when().get(members).then().statusCode(200)
                .body("user.id", contains("owner-1", "bob-1"))
                .body("role", contains("OWNER", "EDITOR"));

        // The only owner cannot step down or leave: nobody could manage the project afterwards
        given().contentType(ContentType.JSON).body("{\"role\":\"VIEWER\"}")
                .when().put(members + "/owner-1").then().statusCode(409);
        given().when().delete(members + "/owner-1").then().statusCode(409);

        given().when().delete(members + "/bob-1").then().statusCode(204);
        given().when().get(members).then().body("user.id", contains("owner-1"));
    }

    @Test
    @TestSecurity(user = "viewer-1")
    void viewersReadAndExportButCannotChangeAnything() {
        TestData data = new TestData(dataSource);
        int project = data.member(data.project("Shared"), "owner-2", "OWNER");
        data.member(project, "viewer-1", "VIEWER");
        int useCase = data.useCase(project);
        String json = "{\"name\":\"Mine\",\"appetiteWeeks\":2}";

        given().when().get("/projects/" + project).then().statusCode(200).body("role", equalTo("VIEWER"));
        given().when().get("/use-cases/" + useCase).then().statusCode(200);
        given().when().get("/projects/" + project + "/export/latex").then().statusCode(200);

        given().contentType(ContentType.JSON).body(json).when().put("/projects/" + project).then().statusCode(403);
        given().contentType(ContentType.JSON).body("{}").when().put("/projects/" + project + "/pitch")
                .then().statusCode(403);
        given().when().delete("/use-cases/" + useCase).then().statusCode(403);
        given().when().delete("/projects/" + project).then().statusCode(403);
        given().contentType(ContentType.JSON).body("{\"email\":\"x@example.com\",\"role\":\"OWNER\"}")
                .when().post("/projects/" + project + "/members").then().statusCode(403);

        // Leaving is always allowed; afterwards the project is invisible again
        given().when().delete("/projects/" + project + "/members/viewer-1").then().statusCode(204);
        given().when().get("/projects/" + project).then().statusCode(404);
    }

    @Test
    @TestSecurity(user = "editor-1")
    void editorsChangeContentButNotMembersOrTheProjectsExistence() {
        TestData data = new TestData(dataSource);
        int project = data.member(data.project("Shared"), "owner-3", "OWNER");
        data.member(project, "editor-1", "EDITOR");

        given().contentType(ContentType.JSON).body("{\"problem\":\"Slow\"}")
                .when().put("/projects/" + project + "/pitch").then().statusCode(200);
        given().when().delete("/projects/" + project).then().statusCode(403);
        given().contentType(ContentType.JSON).body("{\"role\":\"OWNER\"}")
                .when().put("/projects/" + project + "/members/editor-1").then().statusCode(403);
    }

    @Test
    @TestSecurity(user = "owner-4")
    void tasksGoOnlyToMembersAndAreReleasedWhenTheyLeave() {
        TestData data = new TestData(dataSource);
        int project = data.member(data.project("Team"), "owner-4", "OWNER");
        data.member(project, "dev-4", "EDITOR");
        data.user("stranger-4");
        int useCase = data.useCase(project);
        String tasks = "/use-cases/" + useCase + "/tasks";

        int task = given().contentType(ContentType.JSON).body("{\"name\":\"Build\",\"assigneeId\":\"dev-4\"}")
                .when().post(tasks).then().statusCode(201)
                .body("assignee.id", equalTo("dev-4"))
                .body("assignee.name", equalTo("dev-4"))
                .extract().path("id");
        given().contentType(ContentType.JSON).body("{\"name\":\"Build\",\"assigneeId\":\"stranger-4\"}")
                .when().post(tasks).then().statusCode(400);

        given().when().delete("/projects/" + project + "/members/dev-4").then().statusCode(204);

        given().when().get("/tasks/" + task).then().statusCode(200).body("assignee", nullValue());
    }

    private static final String FULL_PITCH =
            "{\"problem\":\"P\",\"solution\":\"S\",\"rabbitHoles\":\"R\",\"noGos\":\"N\"}";

    private static void moveTo(int project, String status, int expected) {
        given().contentType(ContentType.JSON).body("{\"status\":\"" + status + "\"}")
                .when().put("/projects/" + project + "/pitch/status").then().statusCode(expected);
    }

    @Test
    @TestSecurity(user = "editor-5")
    void editorsShapeAndPitchButDoNotBet() {
        TestData data = new TestData(dataSource);
        int project = data.member(data.project("Lifecycle"), "owner-5", "OWNER");
        data.member(project, "editor-5", "EDITOR");
        String pitch = "/projects/" + project + "/pitch";

        given().when().get("/projects/" + project).then().statusCode(200).body("pitchStatus", equalTo("SHAPING"));
        moveTo(project, "PITCHED", 409); // nothing written yet
        given().contentType(ContentType.JSON).body(FULL_PITCH).when().put(pitch).then().statusCode(200);
        given().contentType(ContentType.JSON).body("{}")
                .when().put(pitch + "/status").then().statusCode(400);

        moveTo(project, "PITCHED", 200);
        given().contentType(ContentType.JSON).body(FULL_PITCH).when().put(pitch).then().statusCode(409);
        moveTo(project, "BET", 403);
        moveTo(project, "SHAPING", 200);
    }

    @Test
    @TestSecurity(user = "owner-6")
    void ownersBetAndShip() {
        TestData data = new TestData(dataSource);
        int project = data.member(data.project("Lifecycle"), "owner-6", "OWNER");
        given().contentType(ContentType.JSON).body(FULL_PITCH)
                .when().put("/projects/" + project + "/pitch").then().statusCode(200);

        moveTo(project, "PITCHED", 200);
        moveTo(project, "SHIPPED", 409); // it was never bet on
        moveTo(project, "BET", 200);
        moveTo(project, "SHIPPED", 200);
        given().when().get("/projects/" + project).then().statusCode(200).body("pitchStatus", equalTo("SHIPPED"));
        moveTo(project, "SHAPING", 409);
    }
}

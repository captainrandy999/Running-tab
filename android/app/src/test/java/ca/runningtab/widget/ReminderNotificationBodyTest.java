package ca.runningtab.widget;

import static org.junit.Assert.assertEquals;
import org.json.JSONObject;
import org.junit.Test;

public final class ReminderNotificationBodyTest {
    @Test public void absentOrBlankDetailsLeaveOnlyTheTitle() throws Exception {
        JSONObject reminder = new JSONObject().put("title", "Call the supplier");
        assertEquals("", ReminderManager.notificationBody(reminder));
        assertEquals("", ReminderManager.notificationBody(reminder.put("body", " \n\t ")));
        assertEquals("", ReminderManager.notificationBody(reminder.put("body", " Call the supplier ")));
        assertEquals("", ReminderManager.notificationBody(reminder.put("body", JSONObject.NULL)));
        assertEquals("", ReminderManager.notificationBody(reminder.put("body", true)));
    }

    @Test public void detailsKeepTheirLineBreaks() throws Exception {
        JSONObject reminder = new JSONObject().put("title", "Call the supplier")
                .put("body", "  Ask for the revised quote.\nConfirm the delivery date.  ");
        assertEquals("Ask for the revised quote.\nConfirm the delivery date.",
                ReminderManager.notificationBody(reminder));
    }
}

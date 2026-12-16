package com.familyupiguard.agent.data.remote

import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST

interface ApiService {
    @GET("api/v1/config")
    suspend fun getConfig(): Response<AppConfigDto>

    @POST("api/v1/events")
    suspend fun postEvent(@Body event: TransactionEventDto): Response<IngestEventResponse>
}
